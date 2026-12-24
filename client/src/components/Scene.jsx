import { useEffect, useRef, useState } from 'react';
import { EASE } from '../lib/body.js';
import { SCENES } from '../lib/scenes.js';
import { lessMotion } from '../lib/motion.js';
import { Court } from './Court.jsx';

/** A sport being played on its own court. The movement of each scene is data, in lib/scenes.js. */
export function Scene({ sport, paused = false, offset = 0, morphs = false, leaving = false }) {
  const ref = useRef(null);
  const { seconds, players, ball, prop } = SCENES[sport];

  // Start at a different moment, so two cards of the same sport do not move in step.
  useEffect(() => ref.current.setCurrentTime(offset), [offset]);

  // Only move when it can be seen, is not paused, and the person has not asked for less motion.
  useEffect(() => {
    const svg = ref.current;
    if (paused || lessMotion()) {
      svg.pauseAnimations();
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) =>
      entry.isIntersecting ? svg.unpauseAnimations() : svg.pauseAnimations());
    observer.observe(svg);
    return () => observer.disconnect();
  }, [paused]);

  return (
    <div className={leaving ? 'scene scene-leaving' : 'scene'} data-sport={sport} aria-hidden="true" style={morphs ? { viewTransitionName: 'scene' } : undefined}>
      <Court sport={sport} className="scene-floor" />
      <svg ref={ref} viewBox="0 0 320 160" preserveAspectRatio="xMidYMax slice">
        {PROPS[prop]}
        {players.map((p, i) => <Player key={i} seconds={seconds} {...p} />)}
        {ball && <Ball seconds={seconds} {...ball} />}
      </svg>
    </div>
  );
}

/** One sport that melts into the next whenever `sport` changes. */
export function ChangingScene({ sport, paused }) {
  const [scenes, setScenes] = useState([{ id: 0, sport }]);
  const current = scenes.at(-1);
  if (current.sport !== sport) setScenes([current, { id: current.id + 1, sport }]);

  // The old scene stays underneath until the new one has fully arrived.
  useEffect(() => {
    if (scenes.length < 2) return undefined;
    const timer = setTimeout(() => setScenes((all) => all.slice(-1)), 1000);
    return () => clearTimeout(timer);
  }, [scenes]);

  return (
    <div className="stage">
      {scenes.map(({ id, sport: name }) => <Scene key={id} sport={name} paused={paused} leaving={id !== scenes.at(-1).id} />)}
    </div>
  );
}

/** One repeating SVG animation. `frames` is a list of [time, value]. */
function Animate({ type, attribute, frames, seconds, delay = 0, smooth = true }) {
  const Tag = type ? 'animateTransform' : 'animate';
  return (
    <Tag
      attributeName={attribute ?? 'transform'} type={type}
      values={frames.map(([, v]) => v).join(';')} keyTimes={frames.map(([t]) => +t.toFixed(4)).join(';')}
      calcMode={smooth ? 'spline' : 'linear'} keySplines={smooth ? frames.slice(1).map(() => EASE).join(';') : undefined}
      dur={`${seconds}s`} begin={`${-delay * seconds}s`} repeatCount="indefinite"
    />
  );
}

function Player({ shirt, flip = false, holds, poses, seconds, delay }) {
  const timing = { seconds, delay };
  // Column `i` of every pose. SVG turns clockwise, so swinging a limb forward is negative.
  const column = (i, sign = 1) => poses.map((p) => [p[0], sign * p[i]]);
  const joint = (i, children, sign = -1) => (
    <g transform={`rotate(${sign * poses[0][i]})`}>
      <Animate type="rotate" frames={column(i, sign)} {...timing} />
      {children}
    </g>
  );
  const arm = (i, item) => joint(i, (
    <>
      <path className="skin" d="M0 0V11" /><path className="sleeve" d="M0 0V6" />
      <g transform="translate(0 11)">
        {joint(i + 1, <><path className="skin" d="M0 0V11" /><g transform="translate(0 12)">{item}</g></>)}
      </g>
    </>
  ));
  const leg = (i) => joint(i, (
    <>
      <path className="skin leg" d="M0 0V17" /><path className="shorts" d="M0 0V9" />
      <g transform="translate(0 17)">
        {joint(i + 1, <><path className="skin leg" d="M0 0V17" /><path className="sock" d="M0 9V17" /><path className="shoe" d="M0 18H6" /></>)}
      </g>
    </>
  ));

  return (
    <g transform={`translate(${poses[0][1]} ${poses[0][2]})`} className={`player ${shirt}`}>
      <Animate type="translate" frames={poses.map((p) => [p[0], `${p[1]} ${p[2]}`])} {...timing} />
      <g transform={flip ? 'scale(-1 1)' : undefined}>
        <g className="far">{leg(10)}</g>
        {joint(3, (
          <>
            <g transform="translate(0 -21)" className="far">{arm(6)}</g>
            <path className="shirt" d="M0 -1V-20" />
            {shirt === 'away' && <path className="ponytail" d="M-4 -37q-8 2 -7 11" />}
            <circle className="head" cx="2" cy="-34" r="7" />
            <path className="hair" d="M-5 -35a7 7 0 0 1 12.6 -3.4q-5 2.6 -9 1.6 q-1 3 -3.6 1.8z" />
          </>
        ), 1)}
        {leg(8)}
        {/* The front arm is drawn last, so it passes in front of the legs and body. */}
        {joint(3, <g transform="translate(0 -21)">{arm(4, HELD[holds])}</g>, 1)}
      </g>
    </g>
  );
}

/** The angle of a shuttle at each point of its path. It flies cork first, feathers behind. */
const headings = (path) => path.map(([t, x, y], i) => {
  const [, x2, y2] = path[i + 1] ?? path[1];
  return [t, Math.round((Math.atan2(y2 - y, x2 - x) * 180) / Math.PI - 90)];
}).map(([t, angle]) => [t, angle < -180 ? angle + 360 : angle]);

function Ball({ size, color, path, shuttle, seconds }) {
  const last = path.at(-1);
  const gone = last[0] < 1; // it left the picture before the scene starts again
  const frames = gone ? [...path, [1, ...last.slice(1)]] : path;
  return (
    <g>
      <Animate type="translate" frames={frames.map(([t, x, y]) => [t, `${x} ${y}`])} seconds={seconds} smooth={false} />
      {gone && <Animate attribute="opacity" frames={[[0, 1], [last[0] - 0.04, 1], [last[0], 0], [1, 0]]} seconds={seconds} smooth={false} />}
      {shuttle && (
        <g>
          <Animate type="rotate" frames={headings(path)} seconds={seconds} smooth={false} />
          <path d="M-5.5 -10L0 0L5.5 -10Z" fill="#fff" opacity="0.8" />
        </g>
      )}
      <circle r={size} fill={color} stroke="#10241d" strokeWidth="1" />
    </g>
  );
}

const HELD = {
  bat: <path d="M0 -3V6M0 6V27" className="bat" />,
  racket: <g className="racket"><path d="M0 0V13" /><ellipse cy="21" rx="6.5" ry="8.5" /></g>,
  paddle: <circle cy="5" r="6" fill="#d8392b" stroke="#10241d" />,
  barbell: (
    // A barbell seen from the side is just its end plate.
    <g transform="translate(0 4)"><circle r="9.5" fill="#d8392b" stroke="#fff" strokeWidth="1.5" /><circle r="3" fill="#fff" /></g>
  ),
};

const NET = <pattern id="mesh" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M6 0H0V6" /></pattern>;

const PROPS = {
  goal: <g className="prop">{NET}<path d="M272 140V66H308L316 140" /><rect x="272" y="66" width="42" height="74" fill="url(#mesh)" stroke="none" /></g>,
  wickets: <g className="prop thick"><path d="M293 140V104M299 140V104M305 140V104M292 103H306" /></g>,
  net: <g className="prop">{NET}<path d="M160 140V84" className="thick" /><rect x="157" y="84" width="6" height="28" fill="#fff" stroke="none" /></g>,
  highNet: <g className="prop"><path d="M160 140V56" className="thick" /><rect x="157" y="56" width="6" height="34" fill="#fff" stroke="none" /></g>,
  table: (
    <g className="prop"><rect x="94" y="103" width="132" height="6" rx="1" fill="#fff" stroke="none" /><path d="M108 109V140M212 109V140M160 103V93" className="thick" /></g>
  ),
  hoop: (
    <g className="prop"><path d="M284 140V40" className="thick" /><rect x="274" y="22" width="5" height="36" rx="1" fill="#fff" stroke="none" /><path d="M246 54L250 70H264L269 54" /><path d="M244 53H274" stroke="#ffcf3f" strokeWidth="4" /></g>
  ),
  speed: (
    <g className="prop">
      {[[20, 74, 40], [30, 96, 26], [8, 116, 48], [224, 82, 26]].map(([x, y, w], i) => (
        <path key={y} d={`M${x} ${y}h${w}`} opacity="0.6"><Animate type="translate" frames={[[0, '60 0'], [1, '-40 0']]} seconds={0.72} delay={i / 4} smooth={false} /></path>
      ))}
    </g>
  ),
  rack: <g className="prop"><path d="M40 140V96H100V140M40 118H100M220 140V96H280V140M220 118H280" /><g fill="#fff" stroke="none"><circle cx="54" cy="109" r="8" /><circle cx="74" cy="109" r="8" /><circle cx="238" cy="131" r="8" /><circle cx="262" cy="131" r="8" /><circle cx="250" cy="110" r="7" /></g></g>,
  shelves: <g className="prop"><path d="M216 140V60H300V140M216 86H300M216 112H300" /><g fill="#fff" stroke="none"><circle cx="232" cy="78" r="7" /><circle cx="250" cy="78" r="7" /><rect x="266" y="68" width="22" height="17" /><rect x="226" y="95" width="30" height="16" /><circle cx="276" cy="104" r="7" /></g></g>,
};
