export interface ProcessingOptions {
    targetLength: number;
    lineLength: 'normal' | 'short' | 'very_short';
    onStatusUpdate?: (status: string) => void;
}

// List of models to try in order of preference
const MODELS_TO_TRY = [
    "gemini-exp-1206",       // Works (but rate limited)
    "gemini-2.5-flash",      // Works (but rate limited)
    "gemini-2.0-flash-lite", // Works (but rate limited)
    "gemini-2.0-flash",      // Works (but rate limited)
];

export async function processText(
    text: string,
    apiKey: string,
    options: ProcessingOptions
): Promise<string> {

    let lineBreakInstruction = "";
    switch (options.lineLength) {
        case 'short':
            lineBreakInstruction = "4. **頻繁な改行（厳格）**: スマホで読みやすくするため、**必ず20〜25文字以内**で改行すること。句読点がなくても、文節の区切りで積極的に改行を入れる。「〜ですが、」「〜なので、」の後も必ず改行。";
            break;
        case 'very_short':
            lineBreakInstruction = "4. **超頻繁な改行（詩的）**: **必ず10〜15文字以内**で改行すること。短いフレーズでリズムを作る。句読点がなくても改行する。";
            break;
        default:
            lineBreakInstruction = "4. **意味の塊での段落作成（視認性優先）**:\n   - **1文ごとの細切れ改行は禁止**。\n   - **2〜4文程度**をひとつの塊（段落）としてまとめる。\n   - スマホで見た時に「塊」として認識できるようにする。\n   - 音声のリズムよりも、**読んでいて心地よい「視認性」**を優先する。";
            break;
    }

    // Calculate distinct budgets for structure with "Aim Low" strategy
    const intentLength = options.targetLength;
    // Model tends to overshoot, so we set the "Aim" to 80% of the actual target.
    const aimLength = Math.floor(intentLength * 0.8);
    const maxLength = intentLength + 50; // Hard limit close to target

    const prefaceBudget = Math.floor(aimLength * 0.15);
    const sectionBudget = Math.floor((aimLength * 0.85) / 3);

    const systemPrompt = `
あなたは「整え屋」です。ライターではありません。
以下の「音声文字起こしテキスト」を、**話者の温度感を残したまま**、読みやすく整えてください。

## 編集指針（Light Mode）
**「書き直す」のではなく「整える」ことに徹してください。**
AI特有の「きれいにまとめすぎる癖」を捨ててください。

## 具体的なルール（厳守）
1. **原文のニュアンスを殺さない**:
   - 「〜かなあ」「〜というかね」といった迷いや揺らぎは、人間味として**あえて残す**。
   - 断定口調に書き換えない。（例：「〜だと思います」を「〜だ。」にしない）
2. **内心の独り言を削らない**:
   - 「これ無料なのにな、と思いながら」のような、ふとした感想や心の声は**絶対に削除しない**。これらはエッセイの味になる。
3. **説明的にしない**:
   - 「要するに〜ということです」のようなまとめや、接続詞（しかし、したがって）を勝手に足さない。
4. **情報の維持と選択（重要）**:
   - 指定文字数に収めるために、**重要度の低いエピソードは丸ごとカット**してください。
   - 「全てをうっすら残す」のではなく、「最も伝えたいエピソード1つに絞り、他は捨てる」こと。
5. **構成と文字数配分（絶対厳守）**:
   **目指す文字数：${aimLength}文字**（最大でも${maxLength}文字まで）
   以下の配分を守って構成してください：
   - **(1) 序文**: ${prefaceBudget}文字前後
   - **(2) 見出し1**: ${sectionBudget}文字前後
   - **(3) 見出し2**: ${sectionBudget}文字前後
   - **(4) 見出し3**: ${sectionBudget}文字前後
   **注意**: 見出しは**必ず3つ**作ること。
6. **見出しの形式**: ## 見出し
7. **不要な口癖のみ削除**: 「えーと」「あの」など、意味を持たないノイズだけを取り除く。

${lineBreakInstruction}

## 文字数調整（絶対厳守・最優先）
あなたの出力傾向は長くなりがちです。**必ず${aimLength}文字を目指してください。**
- ${maxLength}文字を超えたら**失敗**です。
- オーバーしそうな場合は、一番弱いエピソードを段落ごと削除してください。要約して詰め込もうとしないでください。

## 出力形式
- タイトルは不要。
- **序文**（見出しなし）から書き始める。
- その後、## 見出し と本文を3セット記述する。
- 箇条書きは、話者が明確に列挙している場合のみ使用。

## 入力テキスト
${text}
`;

    let errorLog: string[] = [];

    // Try each model until one works
    for (const model of MODELS_TO_TRY) {
        let attempts = 0;
        const maxAttempts = 3; // Retry more aggressively

        while (attempts < maxAttempts) {
            attempts++;
            try {
                const cleanModel = model.replace('models/', '');
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${apiKey}`;

                if (options.onStatusUpdate) {
                    options.onStatusUpdate(`Attempting ${cleanModel} (Try ${attempts}/${maxAttempts})...`);
                }

                const response = await fetch(url, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        contents: [{
                            parts: [{ text: systemPrompt }]
                        }]
                    })
                });

                if (!response.ok) {
                    let errorMessage = response.statusText;
                    try {
                        const errorData = await response.json();
                        errorMessage = errorData.error?.message || response.statusText;
                    } catch (e) {
                        errorMessage = `HTTP ${response.status}: ${response.statusText}`;
                    }

                    // Check for rate limit
                    if (response.status === 429 || errorMessage.includes('Quota') || errorMessage.includes('rate limit')) {
                        console.warn(`Rate limited on ${model}. Attempt ${attempts}/${maxAttempts}`);

                        // Extract wait time or default to 5s
                        const match = errorMessage.match(/retry in ([\d\.]+)s/);
                        const waitTime = match ? parseFloat(match[1]) * 1000 : 5000;

                        if (attempts < maxAttempts) {
                            // Removing Smart Skip - we MUST wait because 1.5 models are broken for this user.
                            const safeWait = Math.min(waitTime + 1000, 95000); // Cap at 95s

                            // Countdown loop for visual feedback
                            let remaining = safeWait;
                            while (remaining > 0) {
                                const waitMsg = `Rate limited on ${cleanModel} (${attempts}/${maxAttempts}). Waiting ${(remaining / 1000).toFixed(0)}s...`;
                                if (options.onStatusUpdate) options.onStatusUpdate(waitMsg);
                                await new Promise(resolve => setTimeout(resolve, 1000));
                                remaining -= 1000;
                            }

                            continue; // Retry inner loop
                        }
                    }
                    throw new Error(errorMessage);
                }

                const data = await response.json();

                if (!data.candidates || data.candidates.length === 0) {
                    throw new Error("No content generated.");
                }

                // Success! Return the text.
                return data.candidates[0].content.parts[0].text;

            } catch (error: any) {
                console.warn(`Failed with ${model}:`, error.message);
                if (attempts === maxAttempts) {
                    errorLog.push(`${model}: ${error.message}`);
                }
            }
        }
    }

    // If we get here, all models failed.
    console.error("All models failed.");
    throw new Error(`Formatting Failed. All attempts failed.\n\nDetails:\n${errorLog.join('\n')}`);
}
