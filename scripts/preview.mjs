// Local QA harness: exercise the shipped lazy module, with an in-memory DSH slot
// adapter. This file is never included in the plugin or injected into a session.
import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const helpers = await build({
  stdin: {
    contents: `
    import React from 'react'
    import {createRoot} from 'react-dom/client'
    import * as jsx from 'react/jsx-runtime'
    window.__ModuleLoader__={load(payload){
      const client=payload.factory(id=>({'react':React,'react/jsx-runtime':jsx})[id])
      const params=new URLSearchParams(location.search)
      const zh=params.get('lang')!=='en'
      const surfaces=new Map()
      const dispose=[]
      let dicts
      const t=k=>dicts[zh?'zh':'en'][k]
      const ctx={
        effect(fn){dispose.push(fn())}, on(){},
        get(key){if(key==='theme')return {getTheme:()=>({active:{colorScheme:params.get('theme')||'light'}})}},
        slots:{inject(name,fn){return fn()},register(spec,component){surfaces.set(spec.name,[spec,component]);return ()=>{}}},
        locale:{register(ns,tables){dicts=tables;return ()=>{}},bind:()=>t},
        inject(fields,fn){if(fields[0]==='sidebarRightTabs')fn(ctx)},
        sidebarRight:{},sidebarRightTabs:{register(){return ()=>{}}},
        layout:{selectPanel:()=>mount('main')}
      }
      client.apply(ctx)
      // Also exercise the metadata stylesheet path used by the live host.
      for(const item of Object.values(payload.meta?.().stylesheets??{})){
        const style=document.createElement('style')
        style.textContent=item.text()
        document.head.appendChild(style)
        dispose.push(()=>style.remove())
      }
      const root=createRoot(document.querySelector('#app'))
      function mount(slot) {
        const [spec,component]=surfaces.get(slot)
        const {hooks,...props}=spec.inject()
        const source=hooks.theater
        const useTheater=select=>select(React.useSyncExternalStore(source.subscribe,source.getSnapshot))
        const send=action=>props.dispatch({kind:'desk',action})
        const scene=params.get('scene')
        const mode=params.get('mode')
        const size=Number(params.get('size'))
        if(scene||mode||size)send({type:'configure',config:{scene:scene||undefined,mode:mode||undefined,size:size||undefined}})
        if(params.has('pause'))props.dispatch({kind:'toggle-pause'})
        const frame=source.getSnapshot().desk.frame
        const event=frame.plan.events.find(e=>e.kind===params.get('cue'))
        if(event||params.has('ms'))send({type:'seek',time:(event?.time??0)+Number(params.get('ms')||0)})
        if(params.has('key'))send({type:'choose',key:params.get('key')})
        root.render(React.createElement(component,{...props,t,useTheater}))
      }
      mount(({dock:'sidebar.right.pane.tab',settings:'plugins.bundle.config'})[params.get('surface')]||'main')
      window.addEventListener('pagehide',()=>{root.unmount();dispose.reverse().forEach(f=>f?.())},{once:true})
    }}
  `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'browser',
  minify: true,
  write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
})
const source =
  helpers.outputFiles[0].text +
  ';\n' +
  readFileSync('lib/client.js', 'utf8').replace(/\/\/# sourceMappingURL=.*/g, '')
mkdirSync('output', { recursive: true })
writeFileSync(
  'output/preview.html',
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"><title>imbusy · 协作工作台</title><style>html,body,#app{width:100%;height:100%;margin:0;overflow:hidden}</style><div id="app"></div><script>' +
    source.replaceAll('</script', '<\\/script') +
    '</script>',
)
