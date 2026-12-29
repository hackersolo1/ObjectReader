const supabaseC = window.supabase.createClient(
    "https://ymsyjydtpfvckmfrluvj.supabase.co",
    "sb_publishable_DF1WMDX9qH_FgtXFllllrw_GFuQnrsD",
);

const ZXING_URL = "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js";
const FORMATS = ["ean_13", "code_128", "qr_code", "upc_a"];

const scannerBadge = document.getElementById('scannerBadge');
const btnStart = document.getElementById("btnStart");
const btnStop = document.getElementById("btnStop");
const btnUse = document.getElementById("btnUse");
const goToBellow = document.getElementById('goToBellow');
const scannerVideo = document.getElementById("scannerVideo");
const idleScreen = document.getElementById("idleScreenId");
const statusMsg = document.getElementById("statusMsg");
const resultDisplay = document.getElementById("mobileResultDisplay");
const resultSpan = document.getElementById("resultSpan");

const objPanel = document.getElementById("objPanel");
const objLoading = document.getElementById("objLoading");
const objContent = document.getElementById("objContent");
const objError = document.getElementById("objError");
const objName = document.getElementById("objName");
const objCode = document.getElementById("objCode");
const objLocal = document.getElementById("objLocal");
const objLocalInput = document.getElementById("objNameInput");
const objStateInput = document.getElementById('objStateInput');
const needsPhoto = document.getElementById('needsPhoto');
const objPendencia = document.getElementById("objPendencia");
const objObs = document.getElementById("objObs");
const objImage = document.getElementById("objImage");
const takePhoto = document.getElementById("takePhoto");
const sendObj = document.getElementById("sendObj");
const sendLabel = document.getElementById("sendLabel");
const sendIcon = document.getElementById("sendIcon");
const loaderIcon = document.getElementById("loaderIcon");
const sentIcon = document.getElementById("sentIcon");

const escolaSelecionada = document.getElementById('escolaSelecionada');

const manualCodeInput = document.getElementById('manualCodeInput');
const manualCodeBtn = document.getElementById('manualCodeBtn');

// Botões do scanner
const btnTakePhoto = document.getElementById('btnTakePhoto');
const photoScanInput = document.createElement('input');
photoScanInput.type = "file";
photoScanInput.accept = "image/*";
photoScanInput.capture = "environment";
photoScanInput.style.display = "none";
document.body.appendChild(photoScanInput);

let engine = null;
let scannedCode = "";
let currentObj = null;
let photoFile = null;
let enviado = false;

// =============================================
// FUNÇÕES DE ESTADO E VISUAL
// =============================================

function setSendVisual(estado) {
    if (sendIcon) sendIcon.style.display = estado === "idle" ? "inline-block" : "none";
    if (loaderIcon) loaderIcon.style.display = estado === "loading" ? "inline-block" : "none";
    if (sentIcon) sentIcon.style.display = estado === "sent" ? "inline-block" : "none";

    sendObj?.classList.toggle("is-sent", estado === "sent");
};

function normalizarEstado(valor) {
    return (valor || "")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .trim();
}

function isInservivel(d) {
    return normalizarEstado(d?.objState) === "inservivel";
};

function aplicarEstadoVisual() {
    if (!objStateInput) return;

    objStateInput.classList.remove("is-bom", "is-regular", "is-inservivel", "is-vazio");

    const tipo = normalizarEstado(objStateInput.value);

    if (tipo === "bom") objStateInput.classList.add("is-bom");
    else if (tipo === "regular") objStateInput.classList.add("is-regular");
    else if (tipo === "inservivel") objStateInput.classList.add("is-inservivel");
    else objStateInput.classList.add("is-vazio");
}

function precisaNovaFoto(d) {
    if (!isInservivel(d)) return false;

    const temFoto = Boolean(photoFile) || Boolean(d.img_url && d.img_url !== "Sem imagem");
    return !temFoto;
};

function renderPendencia(d) {
    if (!objPendencia) return;

    const pendente = Boolean(d?.pendencia);
    objPendencia.textContent = pendente ? "Pendente" : "Concluído";
    objPendencia.classList.toggle("badge-pendente", pendente);
    objPendencia.classList.toggle("badge-nao-pendente", !pendente);
};

objStateInput?.addEventListener("change", () => {
    if (!currentObj) return;

    currentObj.objState = objStateInput.value || currentObj.objState;
    aplicarEstadoVisual();
    if (needsPhoto) needsPhoto.hidden = !precisaNovaFoto(currentObj);
    updateSendState();
});

function updateSendState() {
    const precisaFoto = precisaNovaFoto(currentObj);
    if (!sendObj) return;

    sendObj.disabled = !currentObj || precisaFoto || enviado;

    if (enviado) {
        sendObj.title = "Objeto já enviado";
        return;
    }

    sendObj.title = precisaFoto
        ? "Tire a foto para liberar o envio"
        : "Enviar objeto e marcar como concluído";
};

// Foto para o objeto (Upload)
const photoInput = document.createElement("input");
photoInput.type = "file";
photoInput.accept = "image/*";
photoInput.capture = "environment";
photoInput.style.display = "none";
document.body.appendChild(photoInput);

takePhoto?.addEventListener("click", () => photoInput.click());

photoInput.addEventListener("change", () => {
    const file = photoInput.files?.[0];
    if (!file) return;

    photoFile = file;

    if (objImage.src.startsWith("blob:")) URL.revokeObjectURL(objImage.src);
    objImage.src = URL.createObjectURL(file);

    if (needsPhoto) needsPhoto.hidden = !precisaNovaFoto(currentObj);
    updateSendState();
    setStatus("Foto registrada!");
});

// =============================================
// MOTORES DE LEITURA
// =============================================

function updateBadge(active) {
    scannerBadge.classList.toggle("active", active);
    scannerBadge.innerHTML = `<span class="badge-dot"></span> ${active ? "Ativo" : "Inativo"}`;
};

function setStatus(message, isError = false) {
    statusMsg.innerText = message;
    statusMsg.style.color = isError ? "var(--red-text)" : "";
};

// Motor nativo (BarcodeDetector)
function createNativeEngine() {
    let stream = null;
    let interval = null;
    let detector = null;
    let stopped = false;

    return {
        name: "native",
        async start(video, onDetect) {
            const supported = await window.BarcodeDetector.getSupportedFormats();
            const formats = FORMATS.filter((f) => supported.includes(f));
            detector = new window.BarcodeDetector(formats.length ? { formats } : undefined);

            stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: { ideal: "environment" },
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                },
            });

            video.srcObject = stream;
            await video.play().catch(() => { });

            stopped = false;
            interval = setInterval(async () => {
                if (stopped || video.readyState < video.HAVE_ENOUGH_DATA) return;

                try {
                    const codes = await detector.detect(video);
                    if (codes.length > 0) onDetect(codes[0].rawValue);
                } catch (err) {
                    console.warn("Erro na detecção nativa:", err);
                }
            }, 300);
        },
        stop() {
            stopped = true;
            clearInterval(interval);
            interval = null;

            if (stream) {
                stream.getTracks().forEach((track) => track.stop());
                stream = null;
            }

            if (scannerVideo.srcObject) scannerVideo.srcObject = null;
        },
    };
};

// Carrega o ZXing apenas quando necessário
function ensureZXing() {
    if (window.ZXing) return Promise.resolve();

    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = ZXING_URL;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Falha ao carregar o ZXing."));
        document.head.appendChild(script);
    });
};

// Motor ZXing para FOTO (estático)
function createZXingPhotoEngine() {
    let reader = null;

    return {
        name: "zxing-photo",
        async start(file, onDetect) {
            await ensureZXing();

            const hints = new Map();
            hints.set(window.ZXing.DecodeHintType.POSSIBLE_FORMATS, [
                window.ZXing.BarcodeFormat.EAN_13,
                window.ZXing.BarcodeFormat.CODE_128,
                window.ZXing.BarcodeFormat.QR_CODE,
                window.ZXing.BarcodeFormat.UPC_A,
            ]);
            hints.set(window.ZXing.DecodeHintType.TRY_HARDER, true);

            reader = new window.ZXing.BrowserMultiFormatReader(hints, 300);

            const url = URL.createObjectURL(file);
            try {
                const result = await reader.decodeFromImageUrl(url);
                if (result) onDetect(result.getText());
            } catch (err) {
                if (err instanceof window.ZXing.NotFoundException) {
                    setStatus("Nenhum código encontrado na foto.", true);
                } else {
                    setStatus(`Erro na leitura: ${err?.message || err}`, true);
                }
            } finally {
                URL.revokeObjectURL(url);
                reader.reset();
                reader = null;
            }
        },
        stop() {
            reader?.reset();
            reader = null;
        },
    };
}

// Só cria engine se o BarcodeDetector existir!
async function createEngine() {
    if ("BarcodeDetector" in window) {
        try {
            const supported = await window.BarcodeDetector.getSupportedFormats();
            if (FORMATS.some((f) => supported.includes(f))) return createNativeEngine();
        } catch (err) {
            console.warn("BarcodeDetector indisponível:", err);
        };
    };

    return null;
}

// =============================================
// VERIFICAÇÃO DE SUPORTE E UI
// =============================================

async function verifyBarCode() {
    let temNativo = false;

    if ("BarcodeDetector" in window) {
        try {
            const supported = await window.BarcodeDetector.getSupportedFormats();
            temNativo = FORMATS.some((f) => supported.includes(f));
        } catch (e) {
            temNativo = false;
        }
    }

    if (!temNativo) {
        if (btnStart) btnStart.style.display = 'none';
        if (btnTakePhoto) btnTakePhoto.style.display = 'flex';
        if (idleScreen) idleScreen.style.display = "none";
    } else {
        if (btnStart) btnStart.style.display = 'flex';
        if (btnTakePhoto) btnTakePhoto.style.display = 'none';
    }
};

// Chama a verificação assim que a página carrega
verifyBarCode();

// =============================================
// AÇÕES DE FOTO DO SCANNER
// =============================================

btnTakePhoto?.addEventListener('click', () => {
    photoScanInput.click();
});

photoScanInput.addEventListener("change", async () => {
    const file = photoScanInput.files?.[0];
    if (!file) return;

    resetResult();
    if (idleScreen) idleScreen.style.display = "none";
    setStatus("Lendo código da foto...");

    const engine = createZXingPhotoEngine();
    await engine.start(file, onDetected);

    // Limpa o input para que a mesma foto possa ser selecionada novamente se precisar
    photoScanInput.value = "";
});

// =============================================
// FLUXO DO SCANNER
// =============================================

function resetResult() {
    scannedCode = "";
    currentObj = null;
    photoFile = null;
    photoInput.value = "";

    resultSpan.textContent = "Aguardando leitura...";
    resultDisplay.classList.remove("has-result");
    btnUse.style.display = "none";
    objPanel.style.display = "none";
    objError.style.display = "none";
    if (needsPhoto) needsPhoto.hidden = true;
    if (objPendencia) {
        objPendencia.textContent = "—";
        objPendencia.classList.remove("badge-pendente", "badge-nao-pendente");
    }

    enviado = false;
    if (sendObj) sendObj.style = "";
    if (sendLabel) sendLabel.textContent = "Enviar";
    if (objStateInput) {
        objStateInput.value = "";
        aplicarEstadoVisual();
    }
    setSendVisual("idle");
    updateSendState();
    objImage.removeAttribute("src");
}

function onDetected(code) {
    if (!code) return;

    scannedCode = code;
    stopScanner();

    resultSpan.textContent = scannedCode;
    resultDisplay.classList.add("has-result");
    btnUse.style.display = "inline-block";
    setStatus("Código capturado!");
};

async function startScanner() {
    if (btnStop.style.display === "flex") return;

    if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("Câmera indisponível: use HTTPS ou localhost.", true);
        return;
    };

    resetResult();

    idleScreen.style.display = "none";
    scannerVideo.style.display = "block";

    try {
        engine = await createEngine();

        if (!engine) {
            setStatus("Seu navegador não suporta leitura ao vivo. Use o botão de tirar foto.", true);
            stopScanner();
            return;
        };

        console.info(`Scanner usando o motor: ${engine.name}`);

        await engine.start(scannerVideo, onDetected);

        btnStart.style.display = "none";
        btnStop.style.display = "flex";

        updateBadge(true);

        const dimensao = scannerVideo.videoWidth
            ? `${scannerVideo.videoWidth}×${scannerVideo.videoHeight}`
            : "vídeo sem frames";

        setStatus(`Aponte para o código... (${engine.name}, ${dimensao})`);

        history.pushState({}, "", "#scanner-ativo");
    } catch (err) {
        console.error("Erro ao iniciar o scanner:", err);

        setStatus(
            err?.name === "NotAllowedError"
                ? "Permissão de câmera negada."
                : err?.message || "Erro ao acessar a câmera.",
            true,
        );

        stopScanner();
    };
};

function stopScanner() {
    engine?.stop();
    engine = null;

    if (scannerVideo) {
        scannerVideo.style.display = "none";
        if (scannerVideo.srcObject) scannerVideo.srcObject = null;
    };

    if ("BarcodeDetector" in window) {
        btnStart.style.display = "flex";
        btnStop.style.display = "none";
    };

    if (idleScreen) idleScreen.style.display = "flex";

    updateBadge(false);

    history.pushState({}, "", "#scanner-inativo");
};

function showObjInfo(d) {
    if (d.objSchool !== escolaSelecionada?.value) {
        setStatus(`Esse objeto é do ${d.objSchool}, mas você está no ${escolaSelecionada?.value}. Troque a escola no seletor`, true);
        return;
    };

    setStatus('Pronto para o próximo!');

    objName.textContent = d.objName;
    objCode.textContent = d.objCode;

    if (objLocal) objLocal.textContent = d.objLocal;
    if (objLocalInput) objLocalInput.value = d.objLocal || "";
    if (objStateInput) {
        objStateInput.value = d.objState || "";
        aplicarEstadoVisual();
    }
    if (objObs) objObs.textContent = d.objObs || "-";
    if (sendLabel) sendLabel.textContent = d.pendencia ? "Enviar" : "Enviar alterações";

    currentObj = d;
    photoFile = null;
    enviado = false;
    photoInput.value = "";

    if (sendObj) sendObj.style = "";

    setSendVisual("idle");

    renderPendencia(d);

    if (needsPhoto) needsPhoto.hidden = !precisaNovaFoto(d);

    updateSendState();

    objImage.src = d.img_url == 'Sem imagem' ? 'https://i.ibb.co/JRh6XXLt/object-reader-foto-placeholder-transparent.png' : d.img_url;

    objPanel.style.display = "block";
    objLoading.style.display = "none";
    objContent.style.display = "flex";
    objError.style.display = "none";

    if (window.matchMedia("(max-width: 768px)").matches) goToBellow.click();
};

btnStart.addEventListener("click", startScanner);
btnStop.addEventListener("click", stopScanner);

btnUse.addEventListener("click", async () => {
    if (!scannedCode) return;

    setStatus("Buscando no banco de dados...");
    objPanel.style.display = "block";
    objLoading.style.display = "flex";
    objContent.style.display = "none";
    objError.style.display = "none";

    modoDeEscaneamento = 'scan';

    const { data, error } = await supabaseC
        .from("ObjInfo")
        .select("*")
        .eq("objCode", scannedCode)
        .single();

    objLoading.style.display = "none";

    if (error || !data) {
        objError.style.display = "flex";
        setStatus("Objeto não encontrado.", true);
        return;
    };

    showObjInfo(data);
});

sendObj?.addEventListener("click", async () => {
    if (!currentObj || sendObj.disabled) return;

    const obj = currentObj;
    const local = (objLocalInput?.value || "").trim() || obj.objLocal || "Desconhecido";

    sendObj.disabled = true;
    setSendVisual("loading");

    setStatus("Enviando...");

    let imgUrl = obj.img_url;
    let imgName = obj.img_name;

    try {
        if (photoFile) {
            const extensao = photoFile.name.split(".").pop()?.toLowerCase() || "jpg";
            
            imgName = `${obj.objCode}-${Date.now()}.${extensao}`;

            if (obj.img_name) {
                await supabaseC.storage.from("codeReaderImgFiles").remove(`private/${obj.img_name}`);
            }

            const { error: uploadError } = await supabaseC.storage
                .from("codeReaderImgFiles")
                .upload(`private/${imgName}`, photoFile);

            if (uploadError) throw uploadError;

            const { data: publicUrl } = supabaseC.storage
                .from("codeReaderImgFiles")
                .getPublicUrl(`private/${imgName}`);

            imgUrl = publicUrl.publicUrl;
        };

        const estado = (objStateInput?.value || "").trim() || obj.objState || "Desconhecido";
        const atualizacao = { 
            objLocal: local, 
            objState: estado, 
            pendencia: false ,
            origem_leitura: modoDeEscaneamento,
        };

        if (photoFile) {
            atualizacao.img_url = imgUrl;
            atualizacao.img_name = imgName;
        };

        const { error: updateError } = await supabaseC
            .from("ObjInfo")
            .update(atualizacao)
            .eq("objCode", obj.objCode);

        if (updateError) throw updateError;

        currentObj = { ...obj, ...atualizacao };
        photoFile = null;
        photoInput.value = "";
        enviado = true;

        renderPendencia(currentObj);

        if (sendLabel) sendLabel.textContent = "Enviado";
        if (needsPhoto) needsPhoto.hidden = !precisaNovaFoto(currentObj);

        setSendVisual("sent");
        updateSendState();

        setStatus("Objeto enviado! Pendência concluída.");

        document.dispatchEvent(new CustomEvent("objinfo:updated"));
    } catch (err) {
        console.error("Erro ao enviar o objeto:", err);

        setStatus(err?.message || "Erro ao enviar o objeto.", true);
        setSendVisual("idle");

        if (sendLabel) sendLabel.textContent = currentObj?.pendencia ? "Enviar" : "Enviar alterações";

        updateSendState();
    };
});

let modoDeEscaneamento;

manualCodeBtn.addEventListener('click', async () => {
    const codigo = manualCodeInput.value.trim();

    if (!codigo) return;

    modoDeEscaneamento = 'manual';

    setStatus("Buscando no banco de dados...");
    objPanel.style.display = "block";
    objLoading.style.display = "flex";
    objContent.style.display = "none";
    objError.style.display = "none";

    const { data, error } = await supabaseC
        .from("ObjInfo")
        .select("*")
        .eq("objCode", codigo)
        .single();

    objLoading.style.display = "none";

    if (error || !data) {
        objError.style.display = "flex";
        setStatus("Objeto não encontrado.", true);
        return;
    };

    showObjInfo(data);
});

manualCodeInput.addEventListener('keydown', async (e) => {
    if (e.key == 'Enter') {
        const codigo = manualCodeInput.value.trim();

        if (!codigo) return;

        modoDeEscaneamento = 'manual';

        setStatus("Buscando no banco de dados...");
        objPanel.style.display = "block";
        objLoading.style.display = "flex";
        objContent.style.display = "none";
        objError.style.display = "none";

        const { data, error } = await supabaseC
            .from("ObjInfo")
            .select("*")
            .eq("objCode", codigo)
            .single();

        objLoading.style.display = "none";

        if (error || !data) {
            objError.style.display = "flex";
            setStatus("Objeto não encontrado.", true);
            return;
        };

        showObjInfo(data);
    };
});