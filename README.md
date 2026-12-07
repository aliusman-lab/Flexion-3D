# FLEXION 3D

**AI-Powered Touchless 3D Neuro-Rehabilitation & Physiotherapy Suite**

FLEXION 3D is a browser-native Human-Computer Interaction (HCI) and physiotherapy web application that turns a standard webcam into a touchless 3D cervical mobility trainer. Using Google MediaPipe facial landmark tracking, One Euro adaptive smoothing, and a React Three Fiber 3D flight corridor (**Horizon Glider**), patients perform guided neck exercises and review post-session Range of Motion (ROM) analytics with zero external hardware.

---

## Key Features

- **Touchless Natural User Interface (NUI):** Operated completely hands-free via real-time head pitch, yaw, and roll tracking.
- **468-Point MediaPipe Face Tracking:** Extracts 3D facial transformation matrices locally in the browser (GPU delegate with automatic CPU fallback) and filters jitter with a One Euro Filter.
- **Neutral Posture Calibration:** Zeroes baseline angles before exercise and tracks session Min/Max ROM across all three cervical axes.
- **3D Horizon Glider Game:** Steer a low-poly glider through spatial target rings across three difficulty corridors:
  - **Easy** (`±20°`, 60s)
  - **Medium** (`±40°`, 75s)
  - **Full ROM** (`±60°`, 90s)
- **Clinical Safety Interlocks:** Full-screen red alert (`Move slowly - unsafe angle`) when `|yaw| > 70°`, `|pitch| > 50°`, or `|roll| > 45°`, pausing ring spawning until posture returns to safe range.
- **Repetition & Consistency Analytics:** Hysteresis-based rep counting (`Left` / `Right` / `Total`), rep duration standard deviation consistency rating, ~10Hz time-series Recharts line chart, and print-ready PDF export (`window.print()`).
- **Local Session History:** Saves sessions to `localStorage` with longitudinal Max ROM progress charts.
- **Debug Mode & Demo Mode (`?demo=1`):** Mouse-driven angle simulation when no webcam is available (`X → Yaw`, `Y → Pitch`, `Shift + X → Roll`) plus `?demo=1` URL parameter to pre-fill 3 improving sample sessions and unlock the QA telemetry panel.

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4
- **3D Engine:** Three.js, React Three Fiber (`@react-three/fiber`), `@react-three/drei`
- **Motion & Audio:** GSAP (scoped animations with `prefers-reduced-motion` support), WebAudio API
- **Computer Vision:** Google MediaPipe (`@mediapipe/tasks-vision` — `FaceLandmarker`)
- **Data Visualization:** Recharts

---

## How to Run Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Add the MediaPipe Face Landmarker model:**
   Download `face_landmarker.task` from Google MediaPipe Storage and place it at:
   ```text
   public/models/face_landmarker.task
   ```
   *(If you skip this step, the app also provides an online CDN fallback button on the calibration screen, or you can toggle **Debug mode** without a camera.)*

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   To launch with pre-populated demo sessions and the QA telemetry panel:
   ```text
   http://localhost:5173/?demo=1
   ```

4. **Build for production:**
   ```bash
   npm run build
   ```

---

## Deploying on Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the project in **Vercel** (`New Project`).
3. Keep the default Vite build settings:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Ensure `public/models/face_landmarker.task` is committed (or use the in-app CDN option) and deploy. HTTPS is automatically provided by Vercel, which browsers require for `getUserMedia` webcam access.

---

## Known Limitations

- **Not Clinical Grade:** Monocular 2D-to-3D webcam pose estimation provides approximate relative angles and is **not** a certified medical goniometer or medical diagnosis.
- **Lighting & Framing Sensitivity:** Low ambient light, strong backlighting, or partial face occlusion degrades landmark stability.
- **Single-Face Tracking:** Configured for `numFaces: 1`; multiple people in frame may cause detection focus shifts.
- **Monocular Depth Error:** Distance variations (`< 35cm` or `> 90cm`) affect perspective projection accuracy.

---

## Future Work

- **Hand & Wrist Module:** 21-point 3D Digital Hand Twin for post-stroke pinch, grip, and wrist flexion/extension therapy.
- **Shoulder & Elbow Module:** 33-point full-body pose tracking for frozen shoulder abduction and elbow extension reach targets.
- **Backend & Clinician Dashboard:** Secure patient authentication, cloud session sync, physiotherapist remote prescription of ROM targets, and longitudinal compliance alerts.
