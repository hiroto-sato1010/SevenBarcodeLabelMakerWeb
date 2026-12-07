const productNameLine1 =
    document.getElementById("productNameLine1");

const productNameLine2 =
    document.getElementById("productNameLine2");

const barcodeNumber =
    document.getElementById("barcodeNumber");

const preview =
    document.getElementById("preview");

const saveButton =
    document.getElementById("saveButton");

const imageInput =
    document.getElementById("imageInput");

const clearImageButton =
    document.getElementById("clearImageButton");


// =========================
// 選択中の画像（データURL）
// =========================

let selectedImageDataUrl = null;


// =========================
// 画像選択
// =========================

imageInput.addEventListener("change", () => {

    const file = imageInput.files[0];

    if (!file) {
        return;
    }

    const reader = new FileReader();

    reader.onload = () => {

        // QRが読みやすくなるよう、
        // 白黒をはっきりさせてから使う
        processQrImage(reader.result);
    };

    reader.readAsDataURL(file);
});


// =========================
// QR画像の白黒はっきり化
// 写真のQRは灰色っぽくて読みにくいため、
// 明暗の境目を自動で見つけて（Otsu法）
// 真っ黒と真っ白に分ける
// =========================

function processQrImage(dataUrl) {

    const img = new Image();

    img.onload = () => {

        try {

            const MAX_SIZE = 1200;

            let w = img.naturalWidth;
            let h = img.naturalHeight;

            if (w > MAX_SIZE || h > MAX_SIZE) {

                const ratio =
                    Math.min(
                        MAX_SIZE / w,
                        MAX_SIZE / h
                    );

                w = Math.round(w * ratio);
                h = Math.round(h * ratio);

            }

            const canvas =
                document.createElement("canvas");

            canvas.width = w;
            canvas.height = h;

            const ctx =
                canvas.getContext("2d");

            ctx.drawImage(img, 0, 0, w, h);

            const imageData =
                ctx.getImageData(0, 0, w, h);

            const data = imageData.data;

            // 明るさの分布を数える
            const hist =
                new Array(256).fill(0);

            for (let i = 0; i < data.length; i += 4) {

                const lum =
                    Math.round(
                        data[i] * 0.299 +
                        data[i + 1] * 0.587 +
                        data[i + 2] * 0.114
                    );

                hist[lum]++;

            }

            // Otsu法で境目を決める
            const total = w * h;

            let sumAll = 0;

            for (let i = 0; i < 256; i++) {

                sumAll += i * hist[i];

            }

            let sumB = 0;
            let countB = 0;
            let maxVar = -1;
            let threshold = 127;

            for (let i = 0; i < 256; i++) {

                sumB += i * hist[i];
                countB += hist[i];

                if (countB === 0 ||
                    countB === total) {

                    continue;

                }

                const meanB = sumB / countB;

                const meanF =
                    (sumAll - sumB) /
                    (total - countB);

                const between =
                    countB *
                    (total - countB) *
                    (meanB - meanF) *
                    (meanB - meanF);

                if (between > maxVar) {

                    maxVar = between;
                    threshold = i;

                }

            }

            // 白黒に分ける
            for (let i = 0; i < data.length; i += 4) {

                const lum =
                    data[i] * 0.299 +
                    data[i + 1] * 0.587 +
                    data[i + 2] * 0.114;

                const v =
                    lum > threshold
                        ? 255
                        : 0;

                data[i] = v;
                data[i + 1] = v;
                data[i + 2] = v;
                data[i + 3] = 255;

            }

            ctx.putImageData(
                imageData,
                0,
                0
            );

            selectedImageDataUrl =
                canvas.toDataURL("image/png");

        } catch (error) {

            // 失敗したら元の画像をそのまま使う
            selectedImageDataUrl = dataUrl;

        }

        clearImageButton.style.display = "";

        updatePreview();

    };

    img.onerror = () => {

        selectedImageDataUrl = dataUrl;

        clearImageButton.style.display = "";

        updatePreview();

    };

    img.src = dataUrl;

}


// =========================
// 画像削除
// =========================

clearImageButton.addEventListener("click", () => {

    selectedImageDataUrl = null;

    imageInput.value = "";

    clearImageButton.style.display = "none";

    updatePreview();
});


// =========================
// JANコード入力
// =========================

barcodeNumber.addEventListener("input", () => {

    barcodeNumber.value =
        barcodeNumber.value
            .replace(/\D/g, "")
            .slice(0, 13);

    updatePreview();
});


// =========================
// 商品名入力
// =========================

productNameLine1.addEventListener(
    "input",
    updatePreview
);

productNameLine2.addEventListener(
    "input",
    updatePreview
);


// =========================
// プレビュー更新
// =========================

function updatePreview() {

    const name1 =
        productNameLine1.value.trim();

    const name2 =
        productNameLine2.value.trim();

    const jan =
        barcodeNumber.value.trim();


    // すべて空欄
    if (!name1 && !name2 && !jan && !selectedImageDataUrl) {

        preview.innerHTML =
            "ここにラベルが表示されます";

        saveButton.disabled = true;

        return;
    }


    // JANが13桁なら保存可能
    saveButton.disabled =
        jan.length !== 13;


    // =========================
    // ラベルHTML
    // =========================

    preview.innerHTML = `
        <div class="label-preview">

            <div class="label-content">

                <div class="label-name line1">
                    ${escapeHtml(name1)}
                </div>

                ${
                    name2
                        ? `
                        <div class="label-name line2">
                            ${escapeHtml(name2)}
                        </div>
                        `
                        : ""
                }

                <svg
                    id="barcodePreview"
                    class="barcode-preview"
                ></svg>

                <div class="label-image-area${selectedImageDataUrl ? " has-image" : ""}">
                    ${
                        selectedImageDataUrl
                            ? `<img src="${selectedImageDataUrl}" alt="">`
                            : ""
                    }
                </div>

            </div>

        </div>
    `;


    // =========================
    // EAN-13生成
    // =========================

    if (jan.length === 13) {

        try {

            JsBarcode(
                "#barcodePreview",
                jan,
                {
                    format: "ean13",

                    width: 1.5,

                    height: 48,

                    displayValue: true,

                    fontSize: 14,

                    margin: 10,

                    marginLeft: 18,

                    marginRight: 18
                }
            );

        } catch (error) {

            console.log(
                "EAN-13生成エラー:",
                error
            );
        }
    }
}


// =========================
// HTML特殊文字対策
// =========================

function escapeHtml(text) {

    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


// =====================================================
// A4横 PNG保存
// =====================================================

saveButton.addEventListener("click", async () => {

    const name1 =
        productNameLine1.value.trim();

    const name2 =
        productNameLine2.value.trim();

    const jan =
        barcodeNumber.value.trim();


    // =========================
    // JAN確認
    // =========================

    if (jan.length !== 13) {

        alert(
            "JANコードを13桁入力してください。"
        );

        return;
    }


    // =========================
    // html2canvas確認
    // =========================

    if (typeof html2canvas === "undefined") {

        alert(
            "PNG保存機能の読み込みに失敗しています。\n" +
            "index.htmlの設定を確認します。"
        );

        return;
    }


    // =================================================
    // 選択画像の読み込み完了を待つ（PNG化で欠けないように）
    // =================================================

    if (selectedImageDataUrl) {

        await new Promise(resolve => {

            const preload = new Image();

            preload.onload = resolve;
            preload.onerror = resolve;

            preload.src = selectedImageDataUrl;
        });
    }


    // =================================================
    // 作成中表示（押したあと無反応に見えないように）
    // =================================================

    const originalButtonText =
        saveButton.textContent;

    saveButton.disabled = true;

    saveButton.textContent = "作成中…";


    // =================================================
    // A4横サイズ
    // 1123 × 794 px
    // =================================================

    const A4_WIDTH = 1123;
    const A4_HEIGHT = 794;


    // =================================================
    // 42面
    // 7列 × 6行
    // =================================================

    const COLS = 7;
    const ROWS = 6;

    // 印刷時にプリンターの印刷不可領域で切れないよう、
    // シートの周囲に余白を取る
    const SHEET_PADDING_X = 28;
    const SHEET_PADDING_Y = 20;

    const LABEL_WIDTH =
        (A4_WIDTH - SHEET_PADDING_X * 2) / COLS;

    const LABEL_HEIGHT =
        (A4_HEIGHT - SHEET_PADDING_Y * 2) / ROWS;


    // =================================================
    // A4シート作成
    // =================================================

    const sheet =
        document.createElement("div");

    sheet.style.position = "fixed";
    sheet.style.left = "-20000px";
    sheet.style.top = "0";

    sheet.style.width =
        `${A4_WIDTH}px`;

    sheet.style.height =
        `${A4_HEIGHT}px`;

    sheet.style.background =
        "#ffffff";

    sheet.style.display =
        "grid";

    sheet.style.gridTemplateColumns =
        `repeat(${COLS}, ${LABEL_WIDTH}px)`;

    sheet.style.gridTemplateRows =
        `repeat(${ROWS}, ${LABEL_HEIGHT}px)`;

    sheet.style.margin = "0";

    sheet.style.boxSizing =
        "border-box";

    sheet.style.padding =
        `${SHEET_PADDING_Y}px ${SHEET_PADDING_X}px`;

    sheet.style.overflow = "hidden";


    // =================================================
    // 42枚作成
    // =================================================

    const nameLines = [];

    for (let i = 0; i < 42; i++) {

        // =========================
        // 1マス
        // =========================

        const label =
            document.createElement("div");

        label.style.width =
            `${LABEL_WIDTH}px`;

        label.style.height =
            `${LABEL_HEIGHT}px`;

        label.style.boxSizing =
            "border-box";

        label.style.background =
            "#ffffff";

        label.style.border =
            "1px solid #555";

        label.style.position =
            "relative";

        label.style.overflow =
            "hidden";


        // =========================
        // 内容全体
        // =========================

        const content =
            document.createElement("div");

        content.style.position =
            "absolute";

        content.style.left =
            "50%";

        content.style.top =
            "50%";

        content.style.transform =
            "translate(-50%, -50%)";

        content.style.width =
            `${LABEL_WIDTH - 10}px`;

        content.style.display =
            "flex";

        content.style.flexDirection =
            "column";

        content.style.alignItems =
            "center";

        content.style.justifyContent =
            "center";

        content.style.textAlign =
            "center";

        content.style.boxSizing =
            "border-box";


        // =================================================
        // 商品名1
        // =================================================

        const line1 =
            document.createElement("div");

        line1.textContent =
            name1;

        line1.style.width =
            "100%";

        line1.style.fontSize =
            "10.5px";

        line1.style.fontWeight =
            "700";

        line1.style.lineHeight =
            "1.05";

        line1.style.whiteSpace =
            "nowrap";

        line1.style.overflow =
            "hidden";

        line1.style.textOverflow =
            "ellipsis";

        line1.style.margin =
            "0";

        line1.style.padding =
            "0";


        content.appendChild(line1);

        nameLines.push(line1);


        // =================================================
        // 商品名2
        // =================================================

        if (name2) {

            const line2 =
                document.createElement("div");

            line2.textContent =
                name2;

            line2.style.width =
                "100%";

            line2.style.fontSize =
                "10.5px";

            line2.style.fontWeight =
                "700";

            line2.style.lineHeight =
                "1.05";

            line2.style.whiteSpace =
                "nowrap";

            line2.style.overflow =
                "hidden";

            line2.style.textOverflow =
                "ellipsis";

            line2.style.margin =
                "1px 0 0 0";

            line2.style.padding =
                "0";


            content.appendChild(line2);

            nameLines.push(line2);
        }


        // =================================================
        // バーコード
        // =================================================

        const barcode =
            document.createElementNS(
                "http://www.w3.org/2000/svg",
                "svg"
            );


        barcode.setAttribute(
            "xmlns",
            "http://www.w3.org/2000/svg"
        );


        barcode.style.display =
            "block";

        barcode.style.width =
            `${LABEL_WIDTH - 58}px`;

        barcode.style.height =
            "27px";

        barcode.style.margin =
            "0 auto";

        barcode.style.overflow =
            "visible";


        content.appendChild(barcode);


        // =================================================
        // 画像スペース（選択した画像を全ラベルに複製）
        // =================================================

        const imageArea =
            document.createElement("div");

        imageArea.style.width =
            `${LABEL_WIDTH - 16}px`;

        imageArea.style.height =
            "68px";

        imageArea.style.margin =
            "0 auto";

        imageArea.style.display =
            "flex";

        imageArea.style.alignItems =
            "center";

        imageArea.style.justifyContent =
            "center";

        imageArea.style.boxSizing =
            "border-box";


        if (selectedImageDataUrl) {

            const img =
                document.createElement("img");

            img.src =
                selectedImageDataUrl;

            img.style.maxWidth =
                "100%";

            img.style.maxHeight =
                "100%";

            img.style.objectFit =
                "contain";

            img.style.display =
                "block";

            imageArea.appendChild(img);
        }


        content.appendChild(imageArea);

        label.appendChild(content);

        sheet.appendChild(label);


        // =================================================
        // EAN-13
        // =================================================

        JsBarcode(
            barcode,
            jan,
            {
                format: "ean13",

                width: 1.2,

                height: 23,

                displayValue: true,

                fontSize: 8,

                marginTop: 1,

                marginBottom: 1,

                marginLeft: 12,

                marginRight: 20
            }
        );
    }


    // =================================================
    // 一時的に画面へ追加
    // =================================================

    document.body.appendChild(sheet);


    // =================================================
    // 品名が枠に収まるよう、長い場合は文字を自動で縮小
    // =================================================

    for (const el of nameLines) {

        let size = 10.5;

        el.style.fontSize =
            `${size}px`;

        while (el.scrollWidth > el.clientWidth && size > 6) {

            size -= 0.5;

            el.style.fontSize =
                `${size}px`;
        }
    }


    // =================================================
    // 描画待ち
    // =================================================

    await new Promise(resolve => {

        requestAnimationFrame(() => {

            requestAnimationFrame(() => {

                setTimeout(
                    resolve,
                    100
                );

            });

        });

    });


    // =================================================
    // PNG化
    // =================================================

    try {

        const canvas =
            await html2canvas(
                sheet,
                {
                    backgroundColor:
                        "#ffffff",

                    scale: 4,

                    width:
                        A4_WIDTH,

                    height:
                        A4_HEIGHT,

                    logging: false,

                    useCORS: false,

                    allowTaint: true
                }
            );


        // =================================================
        // ダウンロード
        // =================================================

        

const blob = await new Promise(resolve => {
    canvas.toBlob(resolve, "image/png");
});

if (!blob) {
    throw new Error("PNGデータの作成に失敗しました。");
}

const url = URL.createObjectURL(blob);

// iPhone / iPadの場合
const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

if (isIOS) {
    // iPhoneでは画像を画面に表示して、
    // 長押しして写真へ保存できるようにする
    const overlay = document.createElement("div");

    overlay.style.position = "fixed";
    overlay.style.top = "0";
    overlay.style.left = "0";
    overlay.style.width = "100%";
    overlay.style.height = "100%";
    overlay.style.background = "rgba(0,0,0,0.95)";
    overlay.style.zIndex = "99999";
    overlay.style.display = "flex";
    overlay.style.flexDirection = "column";
    overlay.style.alignItems = "center";
    overlay.style.justifyContent = "center";
    overlay.style.padding = "20px";
    overlay.style.boxSizing = "border-box";

    const message = document.createElement("div");

    message.textContent =
        "画像を長押しして「写真に保存」してください";

    message.style.color = "#ffffff";
    message.style.fontSize = "18px";
    message.style.fontWeight = "bold";
    message.style.textAlign = "center";
    message.style.marginBottom = "15px";

    const image = document.createElement("img");

    image.src = url;
    image.style.maxWidth = "100%";
    image.style.maxHeight = "80vh";
    image.style.objectFit = "contain";
    image.style.background = "#ffffff";

    const closeButton = document.createElement("button");

    closeButton.textContent = "閉じる";
    closeButton.style.marginTop = "15px";
    closeButton.style.padding = "10px 25px";
    closeButton.style.fontSize = "16px";

    closeButton.addEventListener("click", () => {
        URL.revokeObjectURL(url);
        overlay.remove();
    });

    overlay.appendChild(message);
    overlay.appendChild(image);
    overlay.appendChild(closeButton);

    document.body.appendChild(overlay);

} else {
    // PCでは今まで通り自動ダウンロード
    const link = document.createElement("a");

    // ファイル名には2段目に打ち込んだ文字を使う。
    // ファイル名に使えない文字は取り除く。
    // 2段目が空なら今まで通りの名前。
    const fileNameBase =
        productNameLine2.value
            .trim()
            .replace(/[\\/:*?"<>|]/g, "");

    link.download =
        fileNameBase
            ? `${fileNameBase}.png`
            : "SevenBarcodeLabel_A4横.png";
    link.href = url;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
}


        // PNG保存と同時に履歴へも追加する
        const historyResult = addCurrentToHistory();

        if (historyResult === "added" ||
            historyResult === "updated") {

            showHistoryMessage(
                "PNGを保存し、履歴にも追加しました。"
            );

        } else if (historyResult === "quota") {

            showHistoryMessage(
                "PNGは保存しましたが、履歴の保存容量がいっぱいで履歴には追加できませんでした。"
            );
        }


    } catch (error) {

        console.error(
            "PNG保存エラー:",
            error
        );

        alert(
            "PNG保存に失敗しました。\n\n" +
            error.message
        );


    } finally {

        sheet.remove();

        saveButton.disabled = false;

        saveButton.textContent =
            originalButtonText;
    }

});


// =====================================================
// 履歴（保存ボタンで保存する方式）
// 商品名・JAN・画像をセットでブラウザ内に保存し、
// 選ぶだけで呼び出せるようにする
// =====================================================

const HISTORY_KEY = "bakingLabelHistoryV1";

const historySaveButton =
    document.getElementById("historySaveButton");

const historyMessage =
    document.getElementById("historyMessage");

const historyList =
    document.getElementById("historyList");

const historyCount =
    document.getElementById("historyCount");

const historyClearButton =
    document.getElementById("historyClearButton");


function loadHistory() {

    try {

        const raw =
            localStorage.getItem(HISTORY_KEY);

        if (!raw) {
            return [];
        }

        const list = JSON.parse(raw);

        return Array.isArray(list) ? list : [];

    } catch (error) {

        return [];
    }
}


function storeHistory(list) {

    localStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(list)
    );
}


function showHistoryMessage(text) {

    historyMessage.textContent = text;
}


// =========================
// 現在の入力内容を履歴へ追加
// 戻り値: "added" | "updated" | "invalid" | "quota"
// =========================

function addCurrentToHistory() {

    const name1 =
        productNameLine1.value.trim();

    const name2 =
        productNameLine2.value.trim();

    const jan =
        barcodeNumber.value.trim();


    if (!name1 || jan.length !== 13) {
        return "invalid";
    }


    const entry = {
        id: Date.now(),
        name1: name1,
        name2: name2,
        jan: jan,
        image: selectedImageDataUrl
    };


    const list = loadHistory();

    // 同じ商品名＋JANがあれば上書き（一番上へ移動）
    const existingIndex = list.findIndex(item =>
        item.name1 === entry.name1 &&
        item.name2 === entry.name2 &&
        item.jan === entry.jan
    );

    const isUpdate = existingIndex >= 0;

    if (isUpdate) {
        list.splice(existingIndex, 1);
    }

    list.unshift(entry);


    try {

        storeHistory(list);

    } catch (error) {

        return "quota";
    }


    renderHistory();

    return isUpdate ? "updated" : "added";
}


// =========================
// 履歴に保存ボタン
// =========================

historySaveButton.addEventListener("click", () => {

    const name1 =
        productNameLine1.value.trim();

    const jan =
        barcodeNumber.value.trim();


    if (!name1) {

        alert("商品名を入力してください。");
        return;
    }

    if (jan.length !== 13) {

        alert("JANコードを13桁入力してください。");
        return;
    }


    const result = addCurrentToHistory();

    if (result === "quota") {

        alert(
            "保存できませんでした。\n" +
            "ブラウザの保存容量がいっぱいの可能性があります。\n" +
            "古い履歴を削除してからお試しください。"
        );

        return;
    }

    showHistoryMessage(
        result === "updated"
            ? "履歴を上書き保存しました。"
            : "履歴に保存しました。"
    );
});


// =========================
// 履歴リスト表示
// =========================

function renderHistory() {

    const list = loadHistory();

    historyCount.textContent =
        list.length ? `（${list.length}件）` : "";

    historyClearButton.style.display =
        list.length ? "" : "none";

    historyList.innerHTML = "";


    if (!list.length) {

        const empty = document.createElement("div");

        empty.className = "history-empty";
        empty.textContent = "まだ保存がありません。";

        historyList.appendChild(empty);

        return;
    }


    for (const item of list) {

        const row = document.createElement("div");

        row.className = "history-item";


        // QR画像サムネイル
        if (item.image) {

            const thumb = document.createElement("img");

            thumb.className = "history-thumb";
            thumb.src = item.image;
            thumb.alt = "";

            row.appendChild(thumb);

        } else {

            const thumbEmpty = document.createElement("div");

            thumbEmpty.className = "history-thumb-empty";

            row.appendChild(thumbEmpty);
        }


        // 商品名とJAN
        const texts = document.createElement("div");

        texts.className = "history-texts";

        const nameDiv = document.createElement("div");

        nameDiv.className = "history-name";
        nameDiv.textContent =
            item.name2
                ? `${item.name1} ${item.name2}`
                : item.name1;

        const janDiv = document.createElement("div");

        janDiv.className = "history-jan";
        janDiv.textContent = item.jan;

        texts.appendChild(nameDiv);
        texts.appendChild(janDiv);

        row.appendChild(texts);


        // 呼び出すボタン
        const loadBtn = document.createElement("button");

        loadBtn.type = "button";
        loadBtn.className = "history-load";
        loadBtn.textContent = "呼び出す";
        loadBtn.dataset.id = item.id;

        row.appendChild(loadBtn);


        // 削除ボタン
        const delBtn = document.createElement("button");

        delBtn.type = "button";
        delBtn.className = "history-del";
        delBtn.textContent = "削除";
        delBtn.dataset.id = item.id;

        row.appendChild(delBtn);


        historyList.appendChild(row);
    }
}


// =========================
// 呼び出す・削除（リスト内のボタン）
// =========================

historyList.addEventListener("click", (event) => {

    const loadBtn =
        event.target.closest(".history-load");

    const delBtn =
        event.target.closest(".history-del");


    if (loadBtn) {

        const id = Number(loadBtn.dataset.id);

        const item =
            loadHistory().find(e => e.id === id);

        if (!item) {
            return;
        }

        productNameLine1.value = item.name1;
        productNameLine2.value = item.name2 || "";
        barcodeNumber.value = item.jan;

        selectedImageDataUrl = item.image || null;

        imageInput.value = "";

        clearImageButton.style.display =
            selectedImageDataUrl ? "" : "none";

        updatePreview();

        showHistoryMessage(
            `「${item.name1}」を呼び出しました。`
        );

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

        return;
    }


    if (delBtn) {

        const id = Number(delBtn.dataset.id);

        const list = loadHistory();

        const item = list.find(e => e.id === id);

        if (!item) {
            return;
        }

        if (!confirm(`「${item.name1}」の履歴を削除しますか？`)) {
            return;
        }

        storeHistory(
            list.filter(e => e.id !== id)
        );

        renderHistory();

        showHistoryMessage("履歴を削除しました。");
    }
});


// =========================
// 履歴を全部削除
// =========================

historyClearButton.addEventListener("click", () => {

    if (!confirm("保存した履歴を全部削除しますか？")) {
        return;
    }

    try {
        localStorage.removeItem(HISTORY_KEY);
    } catch (error) {
        // 失敗しても表示だけはリセットする
    }

    renderHistory();

    showHistoryMessage("履歴を全部削除しました。");
});


// =========================
// 起動時に履歴を表示
// =========================

renderHistory();