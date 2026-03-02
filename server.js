const express = require("express");
const admin = require("firebase-admin");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

// 🔹 Conectar Firebase con clave local
admin.initializeApp({
  credential: admin.credential.cert(require("./serviceAccountKey.json"))
});

const db = admin.firestore();

// =============================
// 🔐 VALIDAR LICENCIA
// =============================
app.post("/validate", async (req, res) => {
  const { license_key, machine_id } = req.body;

  if (!license_key || !machine_id) {
    return res.status(400).json({ status: "missing_data" });
  }

  try {
    const docRef = db.collection("licenses").doc(license_key);
    const doc = await docRef.get();

    // ❌ No existe
    if (!doc.exists) {
      return res.json({ status: "invalid" });
    }

    const data = doc.data();

    // 🚫 Desactivada manualmente
    if (data.status !== "active") {
      return res.json({ status: "blocked" });
    }

    // ⏰ Verificar expiración
    const now = new Date();
    const expires = data.expires_at.toDate();

    if (now > expires) {
      return res.json({ status: "expired" });
    }

    // 🔐 Si no tiene machine_id lo asignamos
    if (!data.machine_id) {
      await docRef.update({ machine_id });
    }

    // 🚨 Si ya está ligada a otra máquina
    if (data.machine_id && data.machine_id !== machine_id) {
      return res.json({ status: "device_mismatch" });
    }

    // ✅ Todo correcto
    return res.json({ status: "ok" });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: "error" });
  }
});

// =============================
// 🚀 INICIAR SERVIDOR
// =============================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});