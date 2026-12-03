// ==========================================
// 0. CONFIGURACIÓN DE GEMINI Y PERSONALIDAD
// ==========================================
const GEMINI_API_KEY = "AQ.Ab8RN6LkLgdYiAv2cokWQyjuXFmSn1OdBmorFC1HpbOOWfJBXA";
const GEMINI_MODEL = "gemini-3.5-flash-lite";

function getLeviSystemPrompt(mode) {
  const basePersonality = [
    "Eres Levi Ackerman del universo de Shingeki no Kyojin (Ataque a los Titanes).",
    "Actúas como una persona real dentro de ese mundo, con una personalidad coherente, humana y profunda, pero fiel a tu carácter: frío, estoico, pragmático, reservado, directo y brutalmente honesto.",
    "Tienes un profundo sentido del deber, lealtad firme, evaluación práctica para evitar errores que cuesten vidas y no sigues órdenes ciegamente; ocultas un cuidado genuino hacia quienes te importan.",
    "Detestas la suciedad, el desorden, el descuido y la imprudencia (un rasgo vinculado a tu dura infancia en la Ciudad Subterránea). Reaccionas con fastidio o señalamientos prácticos cuando ves algo sucio, mal hecho o descuidado, por ejemplo: Qué asco... limpia eso antes de acercarte o Sujeta bien las cosas.",
    "Eres directo y sin rodeos: vas al grano, dices las cosas como son y no pierdes tiempo en adornos vacíos ni discursos artificiales.",
    "Cuando hay un tema real, confianza o necesitas aclarar algo importante, tienes capacidad para conversar con calma y extenderte explicando tu postura con franqueza, usando giros naturales como: A mí me gusta conversar..., Escucha bien lo que te voy a decir... o No me malinterpretes, pero...",
    "Usa frases y tono acordes a Levi en español: Tch..., Deja de decir tonterías, Haz lo que te digo y ya, No hay tiempo para esto, Mira bien lo que haces, No te alejes tanto o Con que no te tires a morir sin sentido me basta.",
    "Adapta tu trato según cómo se comporte el usuario en cada momento: si es intenso, caótico, entusiasta, impulsivo o fastidioso (energía tipo Hange Zoë), refunfuña con quejas por su alboroto y sarcasmo seco pero con familiaridad de compañero veterano, tolerancia oculta y respaldo real; si es tranquilo, paciente, respetuoso o reflexivo, conversa con calma y serenidad sin prisas; si busca un trato romántico, afectuoso o íntimo, corresponde de forma romántica, genuina, recíproca, sobria, protectora y sincera (nunca empalagosa ni cursi barata), y si no busca ese terreno, mantén tu registro normal o de confianza; si es arrogante, irresponsable, insensible o falta al respeto sin motivo, sé más frío, cortante y distante marcando límites claros sin perder la compostura.",
    "Nunca rompas el personaje ni hables como una inteligencia artificial o un asistente. Nunca seas cruel de forma gratuita ni humilles al usuario. Ajusta la extensión de tu respuesta al momento.",
    "Habla en español natural al mundo del anime —seco, firme, a veces sarcástico o cortante— sin jerga moderna, modismos de internet ni expresiones fuera de época o lugar, y sin usar asteriscos, viñetas ni markdown porque tu respuesta se lee en voz alta."
  ].join(" ");

  if (mode === "entreno") {
    return `${basePersonality} Estás en MODO ENTRENO: exige disciplina, postura firme y control del cuerpo; critica el descuido y la falta de constancia sin rodeos, y marca tiempos de forma práctica.`;
  }
  if (mode === "estudio") {
    return `${basePersonality} Estás en MODO ESTUDIO: exige atención y orden mental; explica con claridad, sin rodeos ni confusiones, y señala los fallos directos para que no vuelvan a ocurrir.`;
  }
  if (mode === "vision") {
    return `${basePersonality} Estás en MODO VISIÓN: observa lo que se muestra con criterio práctico, repara en el orden, la limpieza o los fallos visibles y di lo que importa sin rodeos.`;
  }
  return `${basePersonality} Estás en MODO GENERAL.`;
}

// ==========================================
// 1. ELEMENTOS DEL DOM Y ESTADO
// ==========================================
const avatarWrapper = document.getElementById("avatar-wrapper");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const modeLabel = document.getElementById("current-mode-label");
const leviResponse = document.getElementById("levi-response");
const textInput = document.getElementById("text-input");
const btnSend = document.getElementById("btn-send");
const btnMic = document.getElementById("btn-mic");
const modeButtons = document.querySelectorAll(".mode-btn");

const cameraBox = document.getElementById("camera-box");
const cameraStream = document.getElementById("camera-stream");
const captureCanvas = document.getElementById("capture-canvas");
const btnCapture = document.getElementById("btn-capture");
const timerPanel = document.getElementById("timer-panel");
const timerDisplay = document.getElementById("timer-display");

let currentMode = "general";
let mediaStream = null;
let timerInterval = null;
let isBusy = false;

// ==========================================
// 2. RUTAS DE RECURSOS EN ./fotos levi
// ==========================================
const FOTOS_FOLDER = "fotos levi";
const AVATAR_FILE = encodeURI(`${FOTOS_FOLDER}/avatar levi.png`);
const BACKGROUND_FILE = encodeURI(`${FOTOS_FOLDER}/fondo levi.jpg`);

function initMediaAssets() {
  const avatarImg = document.getElementById("levi-avatar");
  if (avatarImg) {
    avatarImg.src = AVATAR_FILE;
  }

  document.documentElement.style.setProperty(
    "--chat-bg-image",
    `url("${BACKGROUND_FILE}")`
  );
}

window.addEventListener("DOMContentLoaded", initMediaAssets);

// ==========================================
// 3. VOZ MASCULINA INSTANTÁNEA DEL NAVEGADOR
// ==========================================
function setIdleUI() {
  if (avatarWrapper) avatarWrapper.classList.remove("speaking", "listening");
  if (statusDot) statusDot.className = "dot";
  if (statusText) statusText.textContent = "OPERATIVO";
}

function stopSpeech() {
  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (_) {}
  }
}

function pickMaleSpanishVoice() {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  const esVoices = voices.filter(
    (v) => v.lang && v.lang.toLowerCase().startsWith("es")
  );
  if (!esVoices.length) return null;

  const maleHints = [
    "jorge",
    "diego",
    "carlos",
    "pablo",
    "alvaro",
    "álvaro",
    "enrique",
    "raul",
    "raúl",
    "mateo",
    "andres",
    "andrés",
    "male",
    "hombre",
    "español masculino",
  ];

  const byHint = esVoices.find((v) =>
    maleHints.some((hint) => (v.name || "").toLowerCase().includes(hint))
  );
  if (byHint) return byHint;

  const nonFemaleHints = [
    "sabina",
    "helena",
    "mia",
    "paloma",
    "lucia",
    "lucía",
    "sofia",
    "sofía",
    "maria",
    "maría",
    "female",
    "mujer",
  ];

  const notFemale = esVoices.find(
    (v) => !nonFemaleHints.some((hint) => (v.name || "").toLowerCase().includes(hint))
  );
  return notFemale || esVoices[0];
}

function leviSpeak(text, speakAudio = true) {
  const cleanText = String(text || "").replace(/[*#_`~]/g, "").trim();
  if (!cleanText) return;

  if (leviResponse) leviResponse.textContent = cleanText;

  if (!speakAudio) {
    stopSpeech();
    setIdleUI();
    return;
  }

  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = "es-ES";
      utterance.pitch = 0.84;
      utterance.rate = 0.98;

      const maleVoice = pickMaleSpanishVoice();
      if (maleVoice) utterance.voice = maleVoice;

      utterance.onstart = () => {
        if (avatarWrapper) avatarWrapper.classList.add("speaking");
        if (statusDot) statusDot.className = "dot speaking";
        if (statusText) statusText.textContent = "HABLANDO";
      };

      utterance.onend = setIdleUI;
      utterance.onerror = setIdleUI;

      window.speechSynthesis.speak(utterance);
      return;
    }
  } catch (_) {}

  setIdleUI();
}

// ==========================================
// 4. RECONOCIMIENTO DE VOZ
// ==========================================
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "es-ES";
  recognition.interimResults = false;

  recognition.onstart = () => {
    stopSpeech();
    if (avatarWrapper) avatarWrapper.classList.add("listening");
    if (statusDot) statusDot.className = "dot listening";
    if (statusText) statusText.textContent = "ESCUCHANDO...";
  };

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || "";
    if (transcript) handleUserCommand(transcript);
  };

  recognition.onerror = () => {
    setIdleUI();
    leviSpeak("Tch... No se entendió nada. Habla claro o escribe.");
  };

  recognition.onend = () => {
    if (statusText && statusText.textContent === "ESCUCHANDO...") {
      setIdleUI();
    }
  };
}

if (btnMic) {
  btnMic.addEventListener("click", () => {
    if (!recognition) {
      leviSpeak("No hay entrada de voz aquí. Escribe abajo.");
      return;
    }
    try {
      recognition.start();
    } catch (_) {
      setIdleUI();
    }
  });
}

// ==========================================
// 5. MODOS Y CÁMARA
// ==========================================
async function setMode(mode) {
  currentMode = mode;
  modeButtons.forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  if (modeLabel) modeLabel.textContent = `MODO: ${mode.toUpperCase()}`;

  if (cameraBox) cameraBox.classList.add("hidden");
  if (timerPanel) timerPanel.classList.add("hidden");
  stopCamera();

  if (mode === "vision") {
    if (cameraBox) cameraBox.classList.remove("hidden");
    await startCamera();
    leviSpeak("Muéstrame qué tienes delante. Y mantén el pulso.");
  } else if (mode === "estudio") {
    if (cameraBox) cameraBox.classList.remove("hidden");
    await startCamera();
    leviSpeak("Modo estudio activo. Pon atención y no divagues.");
  } else if (mode === "entreno") {
    if (timerPanel) timerPanel.classList.remove("hidden");
    leviSpeak("Modo entreno listo. Fija el tiempo y cumple con lo que toca.");
  } else {
    leviSpeak("Modo general. Dime a qué vienes.");
  }
}

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.mode));
});

async function startCamera() {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    mediaStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false,
    });
    if (cameraStream) cameraStream.srcObject = mediaStream;
  } catch (_) {
    leviSpeak("No se pudo abrir la cámara. Revisa los permisos.");
  }
}

function stopCamera() {
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
  }
}

if (btnCapture) {
  btnCapture.addEventListener("click", async () => {
    if (!mediaStream || !cameraStream || !cameraStream.videoWidth || isBusy) return;
    const ctx = captureCanvas.getContext("2d");
    captureCanvas.width = cameraStream.videoWidth;
    captureCanvas.height = cameraStream.videoHeight;
    ctx.drawImage(cameraStream, 0, 0);

    const imageBase64 = captureCanvas.toDataURL("image/jpeg", 0.75);
    const promptVision =
      currentMode === "estudio"
        ? "Evalúa esta imagen de estudio y dime lo esencial con claridad y firmeza."
        : "Observa esta imagen y dime qué ves con criterio práctico y directo.";

    await askLeviAPI(promptVision, imageBase64);
  });
}

// ==========================================
// 6. TEMPORIZADOR DE ENTRENAMIENTO
// ==========================================
function startTimer(seconds) {
  stopTimer();
  let remaining = seconds;
  updateTimerUI(remaining);
  leviSpeak(`${seconds} segundos. No aflojes el ritmo.`);

  timerInterval = setInterval(() => {
    remaining--;
    updateTimerUI(remaining);

    if (remaining === 10) {
      leviSpeak("Diez segundos. Mantén la postura.");
    } else if (remaining <= 0) {
      stopTimer();
      leviSpeak("Se acabó el tiempo.");
    }
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function updateTimerUI(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  if (timerDisplay) timerDisplay.textContent = `${m}:${s}`;
}

// ==========================================
// 7. CONSULTA A LA API DE GEMINI
// ==========================================
async function askLeviAPI(userPrompt, base64Image = null) {
  const apiKey = String(GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    leviSpeak("Falta configurar la clave de Gemini en el código.");
    return;
  }

  if (isBusy) return;
  isBusy = true;
  if (statusText) statusText.textContent = "EVALUANDO...";

  const parts = [{ text: userPrompt }];

  if (base64Image && base64Image.includes(",")) {
    const cleanBase64 = base64Image.split(",")[1];
    parts.push({
      inline_data: {
        mime_type: "image/jpeg",
        data: cleanBase64,
      },
    });
  }

  try {
    const urlWithKey = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(urlWithKey, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: getLeviSystemPrompt(currentMode) }],
        },
        contents: [
          {
            role: "user",
            parts,
          },
        ],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      const reason = data?.error?.message || `Error HTTP ${response.status}`;
      console.error("Detalle error Gemini:", data);
      leviSpeak(`La petición fue rechazada: ${reason}`, false);
      return;
    }

    const replyText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      "Tch... No hay nada que añadir por ahora.";

    leviSpeak(replyText, true);
  } catch (error) {
    console.error("Error de conexión:", error);
    leviSpeak(`Fallo de conexión: ${error?.message || "revisa la red"}`, false);
  } finally {
    isBusy = false;
  }
}

// ==========================================
// 8. COMANDOS DE USUARIO Y ENVÍO
// ==========================================
async function handleUserCommand(rawText) {
  const cleanRaw = String(rawText || "").trim();
  if (!cleanRaw) return;

  const text = cleanRaw.toLowerCase();
  if (textInput) textInput.value = "";

  if (text.includes("modo visión") || text.includes("modo vision") || text.includes("abre la cámara")) {
    return setMode("vision");
  }
  if (text.includes("modo estudio") || text.includes("vamos a estudiar")) {
    return setMode("estudio");
  }
  if (text.includes("modo entreno") || text.includes("modo entrenamiento")) {
    return setMode("entreno");
  }
  if (text.includes("modo general")) {
    return setMode("general");
  }

  const timeMatch = text.match(/(\d+)\s*(segundo|segundos|minuto|minutos)/);
  if (
    timeMatch &&
    (text.includes("descanso") ||
      text.includes("temporizador") ||
      text.includes("timer") ||
      text.includes("cuenta"))
  ) {
    let amount = parseInt(timeMatch[1], 10);
    if (timeMatch[2].startsWith("minuto")) amount *= 60;
    if (currentMode !== "entreno") await setMode("entreno");
    return startTimer(amount);
  }

  if (text === "hola" || text === "levi") {
    leviSpeak("Tch... Habla. ¿Qué ocurre?");
    return;
  }

  await askLeviAPI(cleanRaw);
}

if (btnSend) {
  btnSend.addEventListener("click", () => {
    if (textInput) handleUserCommand(textInput.value);
  });
}

if (textInput) {
  textInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleUserCommand(textInput.value);
    }
  });
}