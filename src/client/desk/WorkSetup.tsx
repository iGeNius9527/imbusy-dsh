import { useEffect, useId, useRef, useState, type KeyboardEvent, type DragEvent } from 'react'
import { briefs, type Mode } from '../../core/desk/catalog.ts'
import {
  preset,
  parseVolume,
  parseChecklist,
  localized,
  stageFor,
  taskTitle,
  validateSaved,
  recognizeHeader,
  workArt,
  type WorkSpec,
  type Detection,
  type SavedWork,
} from '../../core/desk/work.ts'
import {
  developmentBrief,
  intents,
  softwareTask,
  stacks,
  type Software,
} from '../../core/desk/development.ts'
import { kinds, projects, type Stack, type Intent } from '../../core/desk/samples.ts'
import { profiles, workflows, type Profile } from '../../core/desk/workflows.ts'
import { suggestFolder, droppedFolder, suggestFile, folderSupported, importList } from './sources.ts'
import { art, people } from './art.ts'
import { Icon, Modes, Tool, useDesk } from './parts.tsx'

const storageKey = 'dsh.imbusy.work.v1'
type View = 'edit' | 'list' | 'headings' | 'save' | 'delete'
function exists() {
  try {
    return !!localStorage.getItem(storageKey)
  } catch {
    return false
  }
}

export function WorkSetup() {
  const { f, d, l, tr, send, open, setPane, state, dispatch } = useDesk()
  const titleField = useId(),
    volumeField = useId()
  const initial = f.plan.work?.spec ?? preset('warehouse')
  const [spec, update] = useState(initial)
  const [volume, setVolume] = useState(String(initial.volume))
  const [mode, setMode] = useState<Mode>(d.mode)
  const [view, setView] = useState<View>('edit')
  const [available, hasSaved] = useState(exists)
  const [feedback, note] = useState('')
  const [error, fail] = useState('')
  const [list, setList] = useState('')
  const [drag, over] = useState(false)
  const [busy, wait] = useState(false)
  const [suggestion, setSuggestion] = useState<Detection>()
  const root = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const checklistRef = useRef<HTMLInputElement>(null)
  const request = useRef(0)
  const beforeEdit = useRef('')
  const flow = workflows[spec.profile]
  const dev = spec.software
  const brief = dev ? developmentBrief(dev) : flow
  const defaults = localized(spec.unit, flow.unit)[l]
  const errorText = {
    work: tr('请检查岗位、批量和清单。', 'Check the profile, batch size and list.'),
    volume: tr(
      '请输入 1 至 99999。单位限汉字或字母，最多 10 个显示宽度。',
      'Use 1 to 99999 and a short unit of up to 10 columns.',
    ),
    label: tr('标题和任务名需为 1 至 72 个字符的纯文本。', 'Use 1 to 72 plain characters per title or task.'),
    heading: tr('仅在第一行使用一次 # 标题。', 'Use one optional # title on the first line.'),
    count: tr('清单需要 1 至 24 项任务，每行一项。', 'Enter 1 to 24 tasks, one per line.'),
    length: tr('文本超过 32 KiB。', 'Text exceeds 32 KiB.'),
    sheet: tr(
      '无法识别此来源。可改用 CSV 或直接粘贴一行表头。',
      'Cannot read this source. Try CSV or paste one header row.',
    ),
    list: tr(
      '请选择 32 KiB 以内的 UTF-8 文本或 Markdown 清单。',
      'Choose a UTF-8 .txt or .md list of up to 32 KiB.',
    ),
    storage: tr('方案不可用，请检查本机存储。', 'Plan unavailable. Check local storage.'),
  }
  function errorOf(reason: unknown, fallback: keyof typeof errorText = 'work') {
    const k = reason instanceof Error ? reason.message : ''
    fail(Object.hasOwn(errorText, k) ? errorText[k as keyof typeof errorText] : errorText[fallback])
  }
  function cancelRead() {
    request.current++
    wait(false)
  }
  function clear() {
    fail('')
    note('')
  }
  function go(to: View) {
    cancelRead()
    clear()
    setView(to)
    if (to === 'list')
      setList(
        (spec.title ? '# ' + spec.title + '\n' : '') +
          spec.tasks.map((_, i) => taskTitle(spec, i)[l]).join('\n'),
      )
  }
  useEffect(
    () => () => {
      request.current++
    },
    [],
  )
  useEffect(() => {
    const el = root.current!
    const target = el.querySelector<HTMLElement>('[data-ready]') ?? el
    target.focus({ preventScroll: true })
    if (target instanceof HTMLTextAreaElement) target.select()
    if (target !== el) {
      const scroll = el.querySelector<HTMLElement>('.id-setup-body')
      const editor = el.querySelector<HTMLElement>('.id-setup-editor')
      if (scroll && editor)
        scroll.scrollTop += editor.getBoundingClientRect().top - scroll.getBoundingClientRect().top
    }
  }, [view])
  function fill(next: WorkSpec) {
    update(next)
    setVolume(String(next.volume))
  }
  function select(profile: Profile, reset = false, inferred?: Software) {
    cancelRead()
    clear()
    if (!reset) setSuggestion(undefined)
    if (reset || profile !== spec.profile || inferred) {
      const next = preset(profile)
      if (next.software) {
        next.software = inferred ?? (reset ? suggestion?.software : undefined) ?? next.software
        if (!reset) setMode('kanban')
      }
      if (!reset && spec.tasks.every((task) => task !== null)) {
        next.tasks = spec.tasks
        next.title = spec.title
      }
      fill(next)
    }
    setView('edit')
  }
  function chooseProject(software: Software) {
    cancelRead()
    clear()
    update({ ...spec, software })
  }
  function useClue(result: Detection) {
    select(result.profile, false, result.software)
    setSuggestion(result)
  }
  function header(text: string) {
    try {
      if (!text.split(/[\r\n]/, 1)[0]?.trim()) throw Error('sheet')
      useClue(recognizeHeader(text))
    } catch (err) {
      errorOf(err, 'sheet')
    }
  }
  function applyList(text: string) {
    try {
      const tasks = parseChecklist(text)
      update({ ...spec, ...tasks })
      setList('')
      go('edit')
      note(tr('清单已导入，请检查后开始。', 'List imported. Review before starting.'))
    } catch (err) {
      errorOf(err, 'list')
    }
  }
  async function read<T>(
    source: () => Promise<T>,
    success: (result: T) => void,
    fallback: 'sheet' | 'list' = 'sheet',
  ) {
    const id = ++request.current
    wait(true)
    clear()
    try {
      const result = await source()
      if (id === request.current) success(result)
    } catch (err) {
      if (id === request.current && !(err instanceof DOMException && err.name === 'AbortError'))
        errorOf(err, fallback)
    } finally {
      if (id === request.current) wait(false)
    }
  }
  function readList(file: File) {
    void read(
      () => importList(file),
      (items) => {
        update({ ...spec, ...items })
        go('edit')
        setList('')
        note(tr('已导入清单。', 'List imported.'))
      },
      'list',
    )
  }
  function drop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    e.stopPropagation()
    over(false)
    const items = [...e.dataTransfer.items].filter((i) => i.kind === 'file')
    if (items.length !== 1) {
      fail(errorText.sheet)
      return
    }
    const entry = items[0]?.webkitGetAsEntry?.()
    const file = e.dataTransfer.files[0]
    if (view === 'list') {
      if (file && !entry?.isDirectory) readList(file)
      else fail(errorText.list)
    } else if (entry?.isDirectory) void read(() => droppedFolder(entry as FileSystemDirectoryEntry), useClue)
    else if (file) void read(() => suggestFile(file), useClue)
    else fail(errorText.sheet)
  }
  function current(): SavedWork {
    return validateSaved({ mode, spec: { ...spec, ...parseVolume(volume, spec.unit) } })
  }
  function commitVolume() {
    try {
      const result = parseVolume(volume, spec.unit)
      setVolume(String(result.volume))
      update({ ...spec, ...result })
      clear()
    } catch (err) {
      errorOf(err, 'volume')
    }
  }
  function start() {
    if (busy) return
    try {
      const plan = current()
      send({ type: 'start-work', spec: plan.spec, mode: plan.mode })
      if (state.paused) dispatch({ kind: 'toggle-pause' })
      setPane('both')
      open(null)
    } catch (err) {
      errorOf(err)
    }
  }
  function loadSaved() {
    try {
      const plan = validateSaved(JSON.parse(localStorage.getItem(storageKey) ?? 'null'))
      fill(plan.spec)
      setMode(plan.mode)
      setSuggestion(undefined)
      go('edit')
      note(tr('已载入本机保存的方案。', 'Loaded your local plan.'))
    } catch {
      fail(errorText.storage)
    }
  }
  function confirm() {
    try {
      if (view === 'delete') {
        localStorage.removeItem(storageKey)
        hasSaved(false)
        go('edit')
        note(tr('已删除本机方案。', 'Local plan deleted.'))
      } else {
        const plan = current()
        localStorage.setItem(storageKey, JSON.stringify(plan))
        hasSaved(true)
        go('edit')
        note(tr('方案已保存在本机。', 'Plan saved on this device.'))
      }
    } catch (err) {
      errorOf(err, 'storage')
    }
  }
  function focusField(key: string) {
    const input = root.current?.querySelector<HTMLInputElement>('[data-field="' + key + '"]')
    input?.focus()
    input?.select()
  }
  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.nativeEvent.isComposing || e.altKey) return
    const target = e.target as HTMLElement
    if (target instanceof HTMLSelectElement) {
      if (e.key !== 'Escape') e.stopPropagation()
      return
    }
    const raw = e.key
    const key = e.shiftKey && raw.length === 1 ? raw.toUpperCase() : raw
    const input = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
    if (input && e.ctrlKey && key === 'u') {
      e.preventDefault()
      e.stopPropagation()
      const field = target.dataset.field
      if (target instanceof HTMLTextAreaElement) setList('')
      else if (field === 'v') setVolume('')
      else if (field === '0') update({ ...spec, title: '' })
      else if (field) rename(Number(field) - 1, '')
      else target.value = ''
      return
    }
    if (e.metaKey || e.ctrlKey) return
    if (key === 'Escape' && view !== 'edit') go('edit')
    else if (input) {
      if (key === 'Escape' && target instanceof HTMLInputElement) {
        const field = target.dataset.field
        if (field === 'v') {
          setVolume(beforeEdit.current)
          target.dataset.undo = 'true'
        }
        if (field === '0') update({ ...spec, title: beforeEdit.current || undefined })
        if (field && Number(field) > 0) rename(Number(field) - 1, beforeEdit.current || null)
        clear()
        root.current?.focus({ preventScroll: true })
      } else if (key === 'Enter' && target instanceof HTMLInputElement) {
        if (view === 'headings') {
          header(target.value)
          target.value = ''
        } else root.current?.focus({ preventScroll: true })
      } else return
    } else if (
      target.closest('button') &&
      (key === 'Enter' || key === ' ') &&
      target.matches(':focus-visible')
    )
      return
    else if (key === 'Enter' && (view === 'save' || view === 'delete')) confirm()
    else if (view !== 'edit') return
    else if (key === 'ArrowDown' || key === 'ArrowUp') {
      const next =
        (profiles.indexOf(spec.profile) + (key === 'ArrowDown' ? 1 : profiles.length - 1)) % profiles.length
      select(profiles[next]!)
      root.current?.querySelector<HTMLElement>('.id-setup-body')?.scrollTo?.(0, 0)
    } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const delta = key === 'ArrowLeft' ? -1 : 1
      if (dev)
        chooseProject({
          ...dev,
          intent: intents[(intents.indexOf(dev.intent) + delta + intents.length) % intents.length]!,
        })
      else fill({ ...spec, volume: Math.min(99999, Math.max(1, spec.volume + delta)) })
    } else if (key === 'v' || /^[0-9]$/.test(key)) focusField(key)
    else if (key === 'h') go('headings')
    else if (key === 'o') fileRef.current?.click()
    else if (key === 'T' || key === 't') go('list')
    else if (key === 's') go('save')
    else if (key === 'p' && available) loadSaved()
    else if (key === 'r') select(spec.profile, true)
    else if (key === 'u' || key === 'w') setMode(key === 'u' ? 'explore' : 'kanban')
    else if (key === 'Enter') start()
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  function rename(i: number, label: string | null) {
    const tasks = [...spec.tasks]
    tasks[i] = label
    update({ ...spec, tasks })
    clear()
  }
  const footer = view === 'save' || view === 'delete'
  const initialTitle = brief.name[l]
  return (
    <div
      className="id-setup"
      data-initial=""
      tabIndex={-1}
      ref={root}
      onKeyDown={onKey}
      data-drag={drag}
      onDragOver={(e) => {
        e.preventDefault()
        over(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) over(false)
      }}
      onDrop={drop}
      onPaste={(e) => {
        if (view === 'edit' && !(e.target instanceof HTMLInputElement)) {
          const text = e.clipboardData.getData('text/plain')
          if (text.includes('\t')) {
            e.preventDefault()
            header(text)
          }
        }
      }}
    >
      <input
        type="file"
        hidden
        ref={fileRef}
        accept=".xlsx,.csv,.txt,.md,.tsv"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void read(() => suggestFile(file), useClue)
        }}
      />
      <input
        type="file"
        hidden
        ref={checklistRef}
        accept=".txt,.md"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) readList(file)
        }}
      />
      <div className="id-setup-body">
        <aside>
          <h4>{tr('选择岗位', 'Workflow')}</h4>
          <div className="id-profiles">
            {profiles.map((profile) => (
              <button
                key={profile}
                type="button"
                data-profile={profile}
                aria-pressed={profile === spec.profile}
                onClick={() => select(profile)}
              >
                <img src={art[workArt[profile]]} alt="" />
                <span>{workflows[profile].name[l]}</span>
                {profile === spec.profile && <Icon name="check" size={15} />}
              </button>
            ))}
          </div>
          <div className="id-source">
            <h4>{tr('帮我选岗位', 'Suggest a workflow')}</h4>
            <Tool icon="list" title={tr('粘贴表头 (H)', 'Paste headings (H)')} onClick={() => go('headings')}>
              {tr('粘贴表头', 'Paste headings')}
            </Tool>
            <Tool
              icon="file"
              title={tr('选择表格 (O)', 'Choose a file (O)')}
              onClick={() => fileRef.current?.click()}
            >
              {tr('选择表格', 'Choose a file')}
            </Tool>
            {folderSupported() && (
              <Tool
                icon="folder"
                title={tr('选择文件夹', 'Choose a folder')}
                onClick={() => void read(suggestFolder, useClue)}
              >
                {tr('选择文件夹', 'Choose folder')}
              </Tool>
            )}
            <p>
              {tr(
                '可拖入表格或项目目录。仅在本机匹配表头或顶层名称。',
                'Drop a sheet or project folder. Only headings or top-level names are matched locally.',
              )}
            </p>
          </div>
        </aside>
        <section className="id-setup-editor">
          {view === 'headings' ? (
            <>
              <h2>{tr('粘贴一行表头', 'Paste a header row')}</h2>
              <p>
                {tr(
                  '仅第一行用于匹配，最多 32 KiB。识别后立即丢弃输入，只显示预设线索。',
                  'Only the first line is matched, up to 32 KiB. Only preset clues are shown.',
                )}
              </p>
              <input
                className="id-private-head"
                data-ready=""
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder={tr('在此粘贴表头，内容会隐藏', 'Paste column names here · masked')}
                onPaste={(e) => {
                  e.preventDefault()
                  header(e.clipboardData.getData('text/plain'))
                  e.currentTarget.value = ''
                }}
                aria-label={tr('表头', 'Headings')}
              />
              <div className="id-sample">
                <span>{tr('用示例试试', 'Try a sample')}</span>
                <b>
                  {tr(
                    '到货日期　采购单　供应商　实收数量',
                    'Arrival date　Purchase order　Supplier　Received qty',
                  )}
                </b>
                <Tool
                  icon="arrow"
                  title={tr('识别示例', 'Try sample')}
                  onClick={() => header('到货日期,采购单,供应商,实收数量')}
                >
                  {tr('识别示例', 'Try sample')}
                </Tool>
              </div>
            </>
          ) : view === 'list' ? (
            <>
              <div className="id-row">
                <h2>{tr('编辑任务清单', 'Edit checklist')}</h2>
                <div className="id-spacer" />
                <Tool
                  icon="file"
                  title={tr('导入文本', 'Import text')}
                  onClick={() => checklistRef.current?.click()}
                >
                  {tr('导入文本', 'Import text')}
                </Tool>
              </div>
              <p>
                {tr(
                  '每行一项，共 1 到 24 项。可在首行用 # 标题 命名。清单文字会显示在屏幕上。',
                  'Add 1–24 tasks, one per line. Begin with an optional # title. These names will be visible on screen.',
                )}
              </p>
              <textarea
                data-ready=""
                rows={9}
                spellCheck={false}
                aria-label={tr('任务清单', 'Checklist')}
                value={list}
                onChange={(e) => {
                  setList(e.target.value)
                  clear()
                }}
              />
              <p>
                {dev
                  ? tr(
                      '支持 UTF-8 文本或 Markdown，最多 32 KiB。改名不会改变各岗位的示例代码和测试。',
                      'UTF-8 text or Markdown up to 32 KiB. Renaming tasks preserves the example code and checks for each role.',
                    )
                  : tr(
                      '支持 UTF-8 的 TXT 和 Markdown，最多 32 KiB。超过五项时，中间任务按原顺序分三组并行。',
                      'UTF-8 TXT or Markdown up to 32 KiB. Longer lists keep the first and last tasks and run the rest in three groups.',
                    )}
              </p>
            </>
          ) : (
            <>
              <div className="id-row id-form-head" data-project={!!dev}>
                <div>
                  <label htmlFor={titleField}>{tr('工作名称', 'Name')}</label>
                  <input
                    id={titleField}
                    data-field="0"
                    aria-label={tr('工作名称', 'Name')}
                    value={spec.title ?? initialTitle}
                    placeholder={initialTitle}
                    onFocus={(e) => {
                      beforeEdit.current = spec.title ?? ''
                      e.target.select()
                    }}
                    onChange={(e) => {
                      update({ ...spec, title: e.target.value })
                      clear()
                    }}
                    onBlur={() => {
                      if (spec.title === '') update({ ...spec, title: undefined })
                    }}
                  />
                </div>
                {dev ? (
                  <div className="id-project-fields">
                    <label>
                      {tr('技术栈', 'Stack')}
                      <select
                        data-select="stack"
                        aria-label={tr('技术栈', 'Stack')}
                        value={dev.stack}
                        onChange={(e) => chooseProject({ ...dev, stack: e.target.value as Stack })}
                      >
                        {stacks.map((stack) => (
                          <option key={stack} value={stack}>
                            {stack === 'general' ? tr('通用', 'General') : projects[stack].label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {tr('任务类型', 'Task type')}
                      <select
                        data-select="intent"
                        aria-label={tr('任务类型', 'Task type')}
                        value={dev.intent}
                        onChange={(e) => chooseProject({ ...dev, intent: e.target.value as Intent })}
                      >
                        {intents.map((intent) => (
                          <option key={intent} value={intent}>
                            {kinds[intent].label[l]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                ) : (
                  <div>
                    <label htmlFor={volumeField}>
                      {tr('模拟批量', 'Batch size')} <small>{tr('可带单位', '+ unit')}</small>
                    </label>
                    <div className="id-quantity">
                      <input
                        id={volumeField}
                        data-field="v"
                        aria-label={tr('模拟批量', 'Batch size')}
                        inputMode="text"
                        value={volume}
                        title={tr('可直接输入 80 箱 或 200件', 'Examples · 80 boxes or 200 pcs')}
                        onFocus={(e) => {
                          beforeEdit.current = volume
                          e.target.select()
                        }}
                        onChange={(e) => {
                          setVolume(e.target.value)
                          clear()
                        }}
                        onBlur={(e) => {
                          if (e.target.dataset.undo) delete e.target.dataset.undo
                          else commitVolume()
                        }}
                      />
                      {!/[^\d\s]/.test(volume) && <span>{defaults}</span>}
                    </div>
                  </div>
                )}
              </div>
              <p className="id-goal">{brief.goal[l]}</p>
              {dev && (
                <div className="id-dev-notice">
                  <Icon name="lock" size={14} />
                  <span>
                    {tr(
                      '可拖入 Git 项目识别技术栈。不会读取代码和分支，测试结果均为模拟。',
                      'Drop a Git project to suggest a stack. Code and branches stay private. Tests are simulated.',
                    )}
                  </span>
                </div>
              )}
              {suggestion && (!dev || suggestion.software?.stack === dev.stack) && (
                <div className="id-clue">
                  <Icon name="check" size={15} />
                  {suggestion.clues.length
                    ? tr('匹配线索', 'Clues') + ' · ' + suggestion.clues.map((c) => c[l]).join(' · ')
                    : tr('未找到明确线索，暂选日常事务。', 'No clear match. Using daily work.')}
                </div>
              )}
              <div className="id-row id-check-head">
                <h4>
                  {tr('任务清单', 'Tasks')} <span>{spec.tasks.length}</span>
                </h4>
                <div className="id-spacer" />
                <Tool icon="edit" title={tr('编辑清单 (T)', 'Edit checklist (T)')} onClick={() => go('list')}>
                  {tr('编辑清单', 'Edit list')}
                </Tool>
                <Tool
                  icon="reset"
                  title={tr('重置岗位预设 (R)', 'Reset workflow (R)')}
                  onClick={() => select(spec.profile, true)}
                />
              </div>
              <div className="id-assignments">
                {spec.tasks.map((label, i) => {
                  const step = dev ? softwareTask(dev, i) : flow.steps[stageFor(i, spec.tasks.length)]!
                  return (
                    <div key={i}>
                      <img src={people[i]} alt="" />
                      <span>{briefs[dev ? 'order-service' : 'store-video'].people[i]![l]}</span>
                      <input
                        data-field={i + 1}
                        aria-label={tr('任务 ', 'Task ') + (i + 1)}
                        value={label ?? taskTitle(spec, i)[l]}
                        onFocus={(e) => {
                          beforeEdit.current = label ?? ''
                          e.target.select()
                        }}
                        onChange={(e) => rename(i, e.target.value)}
                        title={label ?? step.detail[l]}
                      />
                      <small title={step.output[l]}>{step.output[l]}</small>
                    </div>
                  )
                })}
              </div>
              <div className="id-rule">
                <Icon name="checkBox" size={16} />
                <div>
                  <b>{tr('验收条件', 'Acceptance')}</b>
                  <p>{brief.rule[l]}</p>
                </div>
              </div>
              <div className="id-row id-setup-mode">
                <b>{tr('开始视图', 'Start in')}</b>
                <div className="id-spacer" />
                <Modes mode={mode} onChange={setMode} />
              </div>
            </>
          )}
        </section>
      </div>
      {(error || feedback || busy) && (
        <p className="id-feedback" role="status" data-error={!!error}>
          {error || feedback || tr('正在本机读取…', 'Reading locally…')}
        </p>
      )}
      <footer className="id-setup-footer">
        {footer ? (
          <>
            <div>
              <b>
                {view === 'save'
                  ? tr('保存到本机？', 'Save on this device?')
                  : tr('删除已保存的方案？', 'Delete the saved plan?')}
              </b>
              <p>
                {view === 'save'
                  ? dev
                    ? tr(
                        '仅在本机以明文保存技术栈、任务类型、视图和自填名称，覆盖旧方案。',
                        'Replaces your plain-text plan with the stack, task type, view and your labels on this device.',
                      )
                    : tr(
                        '以明文保存岗位、数量、单位、视图和自填名称。仅保留一份，覆盖旧方案。',
                        'One plain-text plan with profile, volume, unit, view and names. Replaces the previous plan.',
                      )
                  : tr('只删除本机记录，当前预览会保留。', 'Keeps your current preview.')}
              </p>
            </div>
            <Tool title={tr('取消', 'Cancel')} onClick={() => go('edit')}>
              {tr('取消', 'Cancel')}
            </Tool>
            <Tool className="is-primary" title={tr('确认', 'Confirm')} onClick={confirm}>
              {tr('确认', 'Confirm')}
            </Tool>
          </>
        ) : view === 'edit' ? (
          <>
            <Tool icon="save" title={tr('保存方案 (S)', 'Save plan (S)')} onClick={() => go('save')}>
              {tr('保存方案', 'Save')}
            </Tool>
            {available && (
              <>
                <Tool icon="folder" title={tr('载入方案 (P)', 'Load plan (P)')} onClick={loadSaved}>
                  {tr('载入', 'Load')}
                </Tool>
                <Tool
                  icon="bin"
                  title={tr('删除已保存方案', 'Delete saved plan')}
                  onClick={() => go('delete')}
                />
              </>
            )}
            <div className="id-spacer" />
            <span className="id-offline">
              <Icon name="lock" size={13} />
              {tr('离线模拟', 'Offline simulation')}
            </span>
            <Tool
              className="is-primary"
              icon="play"
              title={tr('开始模拟', 'Start simulation')}
              disabled={busy}
              onClick={start}
            >
              {tr('开始模拟', 'Start simulation')}
            </Tool>
          </>
        ) : (
          <>
            <Tool icon="back" title={tr('返回', 'Back')} onClick={() => go('edit')}>
              {tr('返回', 'Back')}
            </Tool>
            <div className="id-spacer" />
            {view === 'list' ? (
              <Tool
                disabled={busy}
                className="is-primary"
                title={tr('使用清单', 'Apply checklist')}
                onClick={() => applyList(list)}
              >
                {tr('使用清单', 'Apply checklist')}
              </Tool>
            ) : (
              <Tool
                className="is-primary"
                title={tr('推荐岗位', 'Suggest workflow')}
                onClick={() =>
                  header(root.current?.querySelector<HTMLInputElement>('.id-private-head')?.value ?? '')
                }
              >
                {tr('推荐岗位', 'Suggest workflow')}
              </Tool>
            )}
          </>
        )}
      </footer>
      {drag && (
        <div className="id-file-drop">
          <Icon name="file" size={24} />
          {view === 'list'
            ? tr('导入任务清单', 'Import checklist')
            : tr('根据表头或名称推荐岗位', 'Suggest a workflow')}
        </div>
      )}
    </div>
  )
}
