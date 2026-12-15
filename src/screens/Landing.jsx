import { LEVEL_LIST } from '../game/levels';
import { UPPER_LIMB_LEVEL_LIST } from '../upperlimb/upperLimbLevels';
import './landing.css';

const modules = [
  ['neck', 'Neck & Cervical', 'Neck', 'Guide a glider through rings by gently turning and tilting your head'],
  ['hand', 'Hand & Wrist', 'Hand', 'Practice finger control or wrist balance with guided targets'],
  ['shoulder', 'Shoulder & Elbow', 'Shoulder', 'Reach targets with controlled shoulder and elbow movements'],
];

const handModes = [
  { id: 'pinch', name: 'Finger Trace', duration: 150, description: 'Follow the ball with each finger and hold to catch it' },
  { id: 'balance', name: 'Wrist Balance', duration: 60, description: 'Tilt your wrist to keep the ball inside the target zone' },
];

const icons = {
  neck: 'M8 21v-4l-3-1v-4H3l2-4a7 7 0 1 1 12 6v3l4 4M10 11l2 2v4l3 4',
  hand: 'M7 13V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-12 5l-5-7q1-3 5 0Z',
  shoulder: 'M3 19l3-12 3-4 4 1v3h-3l1 6c5-6 11-2 10 4-3 5-12 6-18 2ZM11 13l-1 2',
  history: 'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l4 2',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  mouse: 'M6 9a6 6 0 0 1 12 0v6a6 6 0 0 1-12 0ZM12 7v3',
  camera: 'M3 6h12v12H3ZM15 10l6-3v10l-6-3',
  check: 'M4 12l5 5L20 6',
};

function Icon({ name }) {
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={icons[name]} />
  </svg>;
}

export default function Landing({
  selectedModule, onSelectModule, selectedLevelId, onSelectLevel,
  selectedHandMode, onSelectHandMode, selectedUpperLevelId, onSelectUpperLevel,
  debugMode, onToggleDebug, demoMode, historyCount, onStart, onOpenHistory, onOpenSampleReport,
}) {
  const hand = selectedModule === 'hand';
  const [options, selected, select] = {
    neck: [LEVEL_LIST, selectedLevelId, onSelectLevel],
    hand: [handModes, selectedHandMode, onSelectHandMode],
    shoulder: [UPPER_LIMB_LEVEL_LIST, selectedUpperLevelId, onSelectUpperLevel],
  }[selectedModule];
  const current = options.find((option) => option.id === selected) ?? options[0];
  const [, title, , description] = modules.find(([id]) => id === selectedModule);

  return (
    <div className="flex-home">
      <header>
        <div className="flex-logo" aria-label="Flexion">FLE<span>X</span>ION</div>
        <nav aria-label="Exercise area">
          {modules.map(([id, label, short]) => (
            <button key={id} aria-pressed={selectedModule === id} aria-label={label}
              onClick={() => onSelectModule(id)}>
              <Icon name={id} /><span>{label}</span><small>{short}</small>
            </button>
          ))}
        </nav>
        <button className="flex-history" onClick={onOpenHistory}>
          <Icon name="history" /> History{historyCount > 0 && ' (' + historyCount + ')'}
        </button>
      </header>
      <main>
        <section className="flex-hero">
          <h1>{title}</h1>
          <p>{description}</p>
          <button className="flex-start" onClick={onStart} aria-label={
            selectedModule === 'neck' ? 'Start Cervical Session' : 'Start ' + title + ' Session'
          }>Start session <Icon name="arrow" /></button>
        </section>
        <section className="flex-setup">
          <div className="flex-heading">
            <h2>{hand ? 'Choose an exercise' : 'Choose your level'}</h2>
            <span><Icon name="clock" />{current.id === 'pinch' ? 'Up to 30s per finger' : current.duration + ' seconds'}</span>
          </div>
          <div className="flex-options">
            {options.map((option, index) => (
              <button key={option.id} aria-pressed={option.id === selected} onClick={() => select(option.id)}>
                {hand ? <Icon name="hand" /> : <span className="flex-bars" aria-hidden="true">
                  {[1, 2, 3, 4].slice(0, options.length).map((n) =>
                    <i key={n} style={{ height: 5 + n * 4, opacity: n <= index + 1 ? 1 : 0.22 }} />)}
                </span>}
                {option.name}
                {option.id === selected && <Icon name="check" />}
              </button>
            ))}
          </div>
          <p className="flex-detail" aria-live="polite">
            {current.description.replace(/\.$/, '')}
            {!hand && <strong>{current.badge} / {current.ringCount ? current.ringCount + ' rings' : current.nodeCount + ' targets'}</strong>}
          </p>
          <div className="flex-input">
            <span><Icon name={debugMode ? 'mouse' : 'camera'} />{debugMode ? 'Mouse simulation' : 'Camera tracking'}</span>
            <button role="switch" aria-checked={debugMode} aria-label="Toggle Debug mode" onClick={onToggleDebug}>
              Debug mode <b>{debugMode ? 'On' : 'Off'}</b>
            </button>
          </div>
        </section>
        {demoMode && <button className="mx-auto mt-6" onClick={onOpenSampleReport}>View sample report</button>}
      </main>
    </div>
  );
}
