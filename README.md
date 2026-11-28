# 🏎️ NitroRush 3D — Toyota Supra 2JZ First-Person POV Racer

A high-speed, arcade 3D first-person driver POV racing game inspired by iconic Japanese highway battles and the Toyota Supra Mk IV (A80). Built purely with HTML5 Canvas, WebGL/CSS3D effects, and the Web Audio API with realistic procedural 2JZ engine and compressor surge synthesis.

🎮 **Live Game**: [https://nitrorush-ten.vercel.app](https://nitrorush-ten.vercel.app)

---

## ✨ Features

- **Driver Cockpit POV (3D Interior)**:
  - Ergonomic racing steering wheel with realistic rotation physics and center-alignment.
  - Multi-themed cockpits: *Midnight Carbon*, *Cyber Neon Cyan*, and *Sunset Gold Drift*.
  - Functional dashboard cluster: Digital speedometer (km/h), RPM tachometer, boost gauge, gear indicator, and nitro reserves.
  - Dynamic camera immersion: lateral centrifugal lean during turns, speed vibration, and nitro streak warp effect.
- **Iconic Toyota Supra 2JZ Sound Engine**:
  - Procedural twin-oscillator inline-6 engine pitch sweep (52Hz idle to 7500+ RPM redline).
  - High-frequency turbo spooling whistle matching throttle and boost buildup.
  - **Compressor Surge / Turbo Flutter ("STUTTUTTUTUTU")**: authentic multi-burst harmonic fluttering and pneumatic air whoosh when releasing the nitro boost or hitting the brakes.
- **Mobile First Landscape & Gyroscope Controls**:
  - Built exclusively for horizontal landscape view on smartphones (iPhone & Android) with rotation lock alerts.
  - **📱 Gyroscope Steering**: Calibrated motion sensors allow physically turning your phone like a steering wheel to steer left and right with high precision.
  - **🕹️ On-Screen Touch Arrows**: Dual thumb HUD buttons with tactile neon glow feedback.
  - Responsive toggle between Gyroscope and Arrow controls right from the in-game HUD or main menu.
- **Dynamic 3D Highway Environment**:
  - Smooth pseudo-3D road rendering with parabolic hill crests, banked curves, streetlights, and skyline backdrop.
  - AI traffic vehicles navigating multiple highway lanes.
  - Crash detection, combo multiplier scoring system, and high-speed near-miss bonuses.

---

## 🕹️ Controls

### Desktop (Keyboard)
| Action | Key(s) |
| :--- | :--- |
| **Steer Left / Right** | `A` / `D` or `←` / `→` |
| **Nitro Boost (Turbo)** | `W` / `↑` / `Shift` |
| **Brake / Decelerate** | `S` / `↓` / `Space` |
| **Turbo Flutter** | Release Boost button or Brake |
| **Cockpit / Mute** | UI buttons on dashboard |

### Mobile (Landscape Phone)
| Mode | How to Play |
| :--- | :--- |
| **📱 Gyro Mode** | Physically tilt your phone left & right like a racing steering wheel. Tap **⚡ NITRO** to boost, tap **🛑 BRAKE** to slow down. |
| **🕹️ Arrows Mode** | Left thumb steers with **◄ / ►** buttons. Right thumb manages **⚡ NITRO** & **🛑 BRAKE**. |

---

## 🛠️ Tech Stack

- **Graphics**: HTML5 Canvas 2D + 3D Projection Engine + CSS3 Transforms
- **Audio**: Web Audio API (real-time procedural frequency modulation, distortion curves, bandpass filters & noise generation — zero external audio assets required)
- **Sensor API**: DeviceOrientationEvent & Screen Orientation API
- **Deployment**: Vercel

---

## 🚀 Running Locally

Clone this repository and open `index.html` in any modern web browser:

```bash
git clone https://github.com/aaronas1542004/nitrorush.git
cd nitrorush
```

Open `index.html` directly in your browser, or start a local server:

```bash
npx serve .
# Or with Python
python -m http.server 3000
```

---

## 👤 Author

- **Aaron A.S**
- GitHub: [@aaronas1542004](https://github.com/aaronas1542004)
- Email: aaronas1542004@gmail.com
