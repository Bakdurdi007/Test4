const html5QrCode = new Html5Qrcode("reader");
let currentDataObj = null;
let countdownInterval = null;
let remainingSeconds = 0;

const qrConfig = { fps: 10, qrbox: { width: 250, height: 250 } };

// Skanerni ishga tushirish
html5QrCode.start(
    { facingMode: "environment" },
    qrConfig,
    onScanSuccess
).catch(err => console.error("Kamera ochilmadi:", err));

function onScanSuccess(decodedText, decodedResult) {
    console.log("Original:", decodedText);

    try {
        // 1. Base64 dan decode qilish
        let decodedString = decodeURIComponent(escape(window.atob(decodedText)));
        let data = JSON.parse(decodedString);

        currentDataObj = data;
        html5QrCode.stop();

        // 2. Natijani jadval ko'rinishida chiqarish
        const resultDiv = document.getElementById("qr-result");
        resultDiv.innerHTML = `
            <div style="text-align: left; background: #f0f0f0; padding: 15px; border-radius: 10px; border: 2px solid #3498db;">
                <p><b>🔑 Token:</b> <span style="color: #e67e22;">${data.Token}</span></p>
                <p><b>👤 Ism:</b> ${data.FullName}</p>
                <p><b>🏢 Markaz:</b> ${data.CenterName}</p>
                <p><b>📚 Kurs:</b> ${data.CourseName}</p>
                <p><b>💰 Summa:</b> ${data.Amount} so'm</p>
                <p><b>⏳ Vaqt:</b> ${data.Hours}</p>
                <p><b>📅 Sana:</b> ${data.CreatedDate}</p>
            </div>
        `;

        // 3. UI elementlarini boshqarish
        document.getElementById("result-box").classList.remove("hidden");
        document.getElementById("reader").classList.add("hidden");

        const startBtn = document.getElementById("start-btn");
        if (startBtn) {
            startBtn.classList.remove("hidden");
            startBtn.disabled = false;
            startBtn.style.opacity = "1";
        }

        // Status xabarni tozalash
        document.getElementById("status-msg").innerHTML = "";

    } catch (e) {
        alert("Decoding xatosi: " + e.message);
        document.getElementById("qr-result").innerText = decodedText;
        document.getElementById("result-box").classList.remove("hidden");
    }
}

// ASOSIY FUNKSIYA: Ham bazaga yozish, ham taymerni boshlash
async function startLessonTimer() {
    if (!currentDataObj || !currentDataObj.Token) {
        alert("Skanerlangan ma'lumot yoki Token topilmadi!");
        return;
    }

    const msg = document.getElementById("status-msg");
    const startBtn = document.getElementById("start-btn");
    const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbyHwKeR2kJN8Adbn0Y34G_R2toYqcSjC8e2D1tnzY-48pYhWOpfKzb10e6qYyQSQNsFJQ/exec";

    // Tugmani vaqtincha bloklash (ikki marta bosmaslik uchun)
    if(startBtn) startBtn.disabled = true;
    msg.innerHTML = "<span style='color: blue; font-weight: bold;'>🔍 Chek tekshirilmoqda va bazaga yozilmoqda...</span>";

    try {
        const response = await fetch(WEB_APP_URL, {
            method: "POST",
            body: JSON.stringify({
                action: "scanResult",
                instructor: localStorage.getItem("currentUser"),
                clientId: currentDataObj.ID,
                token: currentDataObj.Token,
                clientName: currentDataObj.FullName,
                centerName: currentDataObj.CenterName,
                courseName: currentDataObj.CourseName,
                amount: currentDataObj.Amount,
                paymentType: currentDataObj.PaymentType,
                hours: currentDataObj.Hours,
                createdDate: currentDataObj.CreatedDate
            })
        });

        const res = await response.json();

        if (res.status === "success") {
            // CHEK TOZA: Bazaga yozildi, endi taymerni boshlaymiz
            msg.innerHTML = `<span style='color:green; font-weight:bold;'>✅ ${res.message}</span>`;

            if(startBtn) startBtn.classList.add("hidden"); // Tugmani butkul yashirish
            runCountdownLogic(); // Taymerni ishga tushirish funksiyasi
        } else {
            // CHEK FOYDALANILGAN: Xato xabari
            msg.innerHTML = `<span style='color:red; font-weight:bold; font-size: 1.2rem;'>❌ ${res.message}</span>`;
            if(startBtn) {
                startBtn.disabled = true;
                startBtn.style.opacity = "0.5";
            }
            alert("DIQQAT: " + res.message);
        }
    } catch (error) {
        console.error("Xatolik:", error);
        msg.innerHTML = "<span style='color:red'>Aloqa xatosi! Internetni tekshirib qayta urining.</span>";
        if(startBtn) startBtn.disabled = false;
    }
}

// Taymerni hisoblash va ishga tushirish mantiqi
function runCountdownLogic() {
    const timeValue = parseFloat(currentDataObj.Hours);
    if (isNaN(timeValue)) {
        alert("Vaqt formati noto'g'ri!");
        return;
    }

    // 0.20 -> 20 min, 1 -> 60 min konvertatsiyasi
    if (timeValue < 1) {
        remainingSeconds = Math.round(timeValue * 100 * 60);
    } else {
        remainingSeconds = Math.round(timeValue * 3600);
    }

    const timerDisplay = document.getElementById("timer-display");
    if (timerDisplay) {
        timerDisplay.classList.remove("hidden");
        timerDisplay.classList.add("timer-active");
    }

    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = setInterval(updateTimer, 1000);
}

function updateTimer() {
    if (remainingSeconds <= 0) {
        clearInterval(countdownInterval);
        const endSound = document.getElementById("end-sound");
        if (endSound) endSound.play();
        alert("Mashg'ulot vaqti tugadi!");
        return;
    }

    remainingSeconds--;

    const h = Math.floor(remainingSeconds / 3600);
    const m = Math.floor((remainingSeconds % 3600) / 60);
    const s = remainingSeconds % 60;

    const timeString = h.toString().padStart(2, '0') + ":" +
        m.toString().padStart(2, '0') + ":" +
        s.toString().padStart(2, '0');

    const timerDisplay = document.getElementById("timer-display");
    if (timerDisplay) {
        timerDisplay.innerText = timeString;

        // 10 daqiqa (600 soniya) qolganda ogohlantirish
        if (remainingSeconds === 600) {
            const warnSound = document.getElementById("warning-sound");
            if (warnSound) warnSound.play();
            timerDisplay.style.background = "#f1c40f";
            timerDisplay.style.color = "#000";
        }
    }
}

function restartScanner() {
    window.location.href = window.location.href.split('?')[0] + "?t=" + new Date().getTime();
}