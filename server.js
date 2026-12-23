import express from "express";
import cors from "cors";
import { exec } from "child_process";
import fs from "fs";
import path from "path";
import util from "util";
import "dotenv/config";

const execPromise = util.promisify(exec);
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// Cek apakah server hidup
app.get("/", (req, res) => {
  res.json({ status: "OK", message: "Server Render AnimasiKu Aktif!" });
});

// Endpoint utama untuk membuat video MP4
app.post("/render", async (req, res) => {
  const { idea, style = "Edukasi Santai" } = req.body || {};
  if (!idea) return res.status(400).json({ error: "Ide cerita wajib diisi." });

  const jobId = `job_${Date.now()}`;
  const workDir = path.join("/tmp", jobId);
  fs.mkdirSync(workDir, { recursive: true });

  try {
    // 1. Buat naskah singkat dari Gemini API
    const aiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `Buatkan narasi video vertikal 9:16 bahasa Indonesia tentang: "${idea}". Gaya: ${style}. Cukup 3-4 kalimat mengalir, tanpa format markdown.`
            }]
          }]
        })
      }
    );
    const aiData = await aiRes.json();
    const scriptText = aiData.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
      || `Ini adalah fakta menarik tentang ${idea}.`;

    // 2. Buat suara narator natural bahasa Indonesia (edge-tts)
    const audioPath = path.join(workDir, "voice.mp3");
    const safeText = scriptText.replace(/"/g, "'").replace(/\n/g, " ");
    await execPromise(
      `edge-tts --voice id-ID-ArdiNeural --text "${safeText}" --write-media "${audioPath}"`
    );

    // 3. Render video MP4 vertikal 9:16 (sementara template solid + audio)
    // Tahap berikutnya: ganti bagian ini dengan rekaman Playwright HTML5 Canvas
    const videoPath = path.join(workDir, "output.mp4");
    await execPromise(
      `ffmpeg -y -f lavfi -i color=c=#0f172a:s=1080x1920:r=30 -i "${audioPath}" -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac "${videoPath}"`
    );

    // 4. Kirim file MP4 langsung ke pembeli
    res.download(videoPath, "animasiku-9x16.mp4", () => {
      fs.rmSync(workDir, { recursive: true, force: true });
    });
  } catch (err) {
    fs.rmSync(workDir, { recursive: true, force: true });
    res.status(500).json({ error: `Gagal render: ${err.message}` });
  }
});

app.listen(PORT, () => {
  console.log(`Server AnimasiKu berjalan di port ${PORT}`);
});
