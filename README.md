# FLEXION 3D

**AI-Powered Touchless 3D Neuro-Rehabilitation & Physiotherapy Suite**

FLEXION 3D is a browser-native Human-Computer Interaction (HCI) and physiotherapy web application that turns a standard webcam into a touchless rehabilitation platform. Using local Google MediaPipe landmark tracking, One Euro adaptive smoothing, a React Three Fiber 3D flight corridor (**Horizon Glider**), and a 2D **Hand & Wrist** dexterity trainer, patients perform guided mobility exercises and review clinical Range of Motion (ROM) reports directly in the browser with zero external hardware.

---

## Final Features

### 1. Neck & Cervical Module (`Horizon Glider`)
- **468-Point Facial Tracking:** Extracts 3D facial transformation matrices locally via MediaPipe `FaceLandmarker` (GPU delegate with automatic CPU fallback) and filters jitter with a One Euro Filter.
- **Neutral Posture Calibration:** Zeroes baseline Pitch, Yaw, and Roll angles before exercise and tracks session Min/Max ROM.
- **3D Horizon Glider:** Steer a low-poly glider through spatial target rings across three difficulty corridors: **Easy (`±20°`, 60s)**, **Medium (`±40°`, 75s)**, and **Full ROM (`±60°`, 90s)**.
- **Safety Interlocks:** Full-screen red alert (`Move slowly - unsafe angle`) when `|yaw| > 70°`, `|pitch| > 50°`, or `|roll| > 45°`, pausing ring spawning until posture returns to safe range.
- **Hysteresis Rep Counter:** Separately counts Left, Right, and Total cervical rotation cycles without jitter double-counting.

### 2. Hand & Wrist Module (`Pinch Catch` & `Wrist Balance`)
- **21-Point Hand Skeleton Tracking:** Uses MediaPipe `HandLandmarker` (`numHands: 1`) with One Euro smoothing.
- **Biomechanical Metrics:** Tracks normalized pinch distance (`thumb 4` to `index 8` over palm scale `0 → 9`), hysteresis pinch open/close reps (`open → close → open`), wrist radial/ulnar deviation (`landmarks 0, 5, 9, 17`), and per-finger curl percentages (`Thumb → Pinky`).
- **Dual Exercise Modes:** **Pinch Catch** (guide index cursor onto glowing teal targets and pinch) and **Wrist Balance** (tilt wrist left/right to keep a ball inside a dynamic teal target zone).

### 3. Clinical Reporting, History & QA Tools
- **Post-Session Report:** Displays Min/Max ROM, accuracy %, completed reps, rep duration consistency (`σ`), safety alerts, ~10 Hz Recharts time-series curves, `"Good / Improve"` summary, `"Print / Save PDF"` (`window.print()`), and the non-diagnostic disclaimer.
- **Local Session History:** Persists sessions in `localStorage` with longitudinal Max ROM progression charts and confirmation-guarded `"Delete All"`.
- **Debug Mode & Demo Mode (`?demo=1`):** Mouse simulation for both Neck (`X → Yaw`, `Y → Pitch`, `Shift+X → Roll`) and Hand (`Move → Cursor`, `Click → Pinch`, `Wheel → Wrist`), plus `?demo=1` to pre-seed 3 improving sessions and open a live QA telemetry panel.
- **UX, Audio & Performance:** Pre-session safety checklist (`Instructions`), `ErrorBoundary`, branded `Loader`, 5s no-face recovery `Toast`, optional WebAudio cues with Mute toggle, keyboard shortcuts (`Space` pause, `Esc` end), mobile DPR capping (`1.5`), and tab-visibility auto-pausing.

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4
- **3D Engine:** Three.js, React Three Fiber (`@react-three/fiber`), `@react-three/drei`
- **Motion & Audio:** GSAP (`gsap.context()` with `prefers-reduced-motion`), WebAudio API
- **Computer Vision:** Google MediaPipe (`@mediapipe/tasks-vision` — `FaceLandmarker` & `HandLandmarker`)
- **Charts:** Recharts

---

## How to Run Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Place MediaPipe model assets in `public/models/`:**
   - `public/models/face_landmarker.task` (for Neck & Cervical)
   - `public/models/hand_landmarker.task` (for Hand & Wrist)
   *(If a local model file is missing, the UI offers a one-click online MediaPipe CDN fallback or Debug Mode.)*

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   Optional Demo Mode URL (pre-seeds 3 improving sessions and unlocks the QA panel):
   ```text
   http://localhost:5173/?demo=1
   ```

4. **Build for production:**
   ```bash
   npm run build
   ```

---

## Deploying on Vercel

1. Push the repository to GitHub, GitLab, or Bitbucket.
2. Create a **New Project** in Vercel and import the repository.
3. Keep Vite's default build settings:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Ensure `/public/models/*.task` files are included in `public/models/` (all assets load via root-relative `/models/...` paths with zero `localhost` references). Vercel serves the app over HTTPS, which browsers require for webcam access.

---

## Screenshots

> Add captured screenshots from your local or deployed build to `docs/screenshots/` and link them below:

| Screen | Description | Preview |
| :--- | :--- | :--- |
| **Landing Hub** | Module cards (Neck & Hand), difficulty selector, Debug toggle | _Add screenshot_ |
| **Calibration & Instructions** | 3-step safety checklist & 468-pt facial mesh calibration | _Add screenshot_ |
| **Horizon Glider (Neck)** | 3D flight corridor, live ROM arc, safety interlocks | _Add screenshot_ |
| **Hand & Wrist Exercise** | 2D teal hand skeleton, Pinch Catch & Wrist Balance HUD | _Add screenshot_ |
| **Clinical Report & History** | Recharts ROM curves, consistency score, PDF export | _Add screenshot_ |

---

## Known Limitations

- **Not Clinical Grade:** Monocular 2D-to-3D webcam tracking provides relative movement estimates and is **not** a medical goniometer or medical diagnosis.
- **Wrist Flexion/Extension Not Tracked:** Forward/backward wrist bending toward the camera is excluded due to monocular depth ambiguity; the Hand & Wrist module tracks pinch, finger curl, and radial/ulnar deviation.
- **Lighting & Framing Dependent:** Low ambient light, strong backlighting, or partial occlusion reduces landmark stability.
- **Single-User Scope:** Configured for `numFaces: 1` and `numHands: 1`.

---

## Future Work

- **Shoulder & Elbow Module:** 33-point full-body pose tracking for frozen shoulder abduction and reach drills.
- **Backend & Clinician Dashboard:** Encrypted cloud storage, clinician-prescribed ROM targets, and remote patient adherence monitoring.
