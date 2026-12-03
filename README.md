# FLEXION 3D

**AI-Powered Touchless 3D Neuro-Rehabilitation & Physiotherapy Suite**

**FLEXION 3D** is a browser-based Human-Computer Interaction (HCI) and digital healthcare platform that transforms physical therapy into an interactive, gamified 3D experience. Using only a standard webcam or smartphone camera—with zero wearables or paid hardware—it tracks joint movements in real time, maps them onto 3D exercises, and generates clinical Range of Motion (ROM) reports.

---

## Core Rehabilitation Modules

1. **Hand & Wrist Rehabilitation**
   - **Focus:** Post-stroke recovery, arthritis, fracture stiffness, and Carpal Tunnel Syndrome.
   - **Tracking:** 21-point 3D hand landmarks (finger pinch/grip and wrist flexion, extension, and tilt).
   - **3D Exercise:** A real-time **3D Digital Hand Twin** mirrors the patient's movements to capture floating 3D therapy orbs and balance spheres.

2. **Neck & Cervical Mobility**
   - **Focus:** Cervical spondylosis, chronic neck stiffness, and desk posture strain.
   - **Tracking:** 468-point facial landmarks (head pitch, yaw, and roll angles).
   - **3D Exercise:** Patients steer a **3D Horizon Glider** through spatial rings using smooth head movements, backed by real-time unsafe-angle alerts.

3. **Upper-Limb (Elbow & Shoulder)**
   - **Focus:** Frozen shoulder, rotator cuff recovery, and post-surgical arm mobility.
   - **Tracking:** 33-point full-body pose landmarks (shoulder elevation, abduction, and elbow flexion).
   - **3D Exercise:** Patients raise and extend their arms in 3D space to reach and activate illuminated target nodes.

---

## Key Features & HCI Design

- **Zero Hardware & 100% Free:** Runs directly on desktop and mobile web browsers using open-source AI vision models.
- **Natural User Interface (NUI):** Completely touchless interaction designed for patients with restricted grip or motor pain.
- **Clinical UI Theme:** Built with a high-contrast **White, Black, and Medical Teal (`#0D9488`)** palette to reduce cognitive load and highlight safe recovery zones.
- **Automated ROM Analytics:** Tracks min/max joint angles in degrees, repetition counts, and session-over-session progress.

---

## Tech Stack

- **Frontend:** React.js (Vite) + Tailwind CSS
- **3D Graphics & Animations:** Three.js (React Three Fiber) + GSAP
- **AI & Computer Vision:** Google MediaPipe (`HandLandmarker`, `FaceLandmarker`, `PoseLandmarker`) + Python / OpenCV
- **Database (Optional):** MongoDB Atlas (Free Tier) for saving patient progress

---

## How It Works (User Flow)

1. **Calibrate:** Open the web app on a laptop or phone, allow camera access, and complete a 3-second baseline posture check.
2. **Select Module:** Choose _Hand & Wrist_, _Neck & Cervical_, or _Upper-Limb_ therapy.
3. **Perform 3D Therapy:** Follow live 3D visual cues and real-time angle gauges to complete repetitions safely.
4. **View Report:** Review achieved Range of Motion (ROM) in degrees, accuracy score, and repetition summary.

---

## Quick Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/your-username/flexion-3d.git
cd flexion-3d

# 2. Install frontend dependencies
npm install

# 3. Start the development server (accessible on mobile via --host)
npm run dev -- --host
```

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
