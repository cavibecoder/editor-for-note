import { useState } from 'react';
import './Formatter.css';
import { processText } from './lib/processor';

interface FormatterProps {
    apiKey: string;
}

export default function Formatter({ apiKey }: FormatterProps) {
    const [inputText, setInputText] = useState('');
    const [outputText, setOutputText] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [targetLength, setTargetLength] = useState(1300);
    const [lineLength, setLineLength] = useState<'normal' | 'short' | 'very_short'>('normal');
    const [statusMessage, setStatusMessage] = useState('');

    const handleFormat = async () => {
        if (!inputText.trim()) return;
        if (!apiKey) {
            alert('Please enter a Google Gemini API Key first.');
            return;
        }

        setIsProcessing(true);
        setStatusMessage('Starting...');
        try {
            const result = await processText(inputText, apiKey, {
                targetLength,
                lineLength,
                onStatusUpdate: (msg) => setStatusMessage(msg)
            });
            setOutputText(result);
        } catch (error: any) {
            console.error('Formatting failed:', error);
            // Display error in output pane to make it copyable
            setOutputText(`⚠️ Error:\n${error.message || error}`);
        } finally {
            setIsProcessing(false);
            setStatusMessage('');
        }
    };

    const copyToClipboard = () => {
        navigator.clipboard.writeText(outputText);
        // thorough feedback would be nice here
    };

    const handleClear = () => {
        if (confirm('Clear both text areas?')) {
            setInputText('');
            setOutputText('');
        }
    };

    return (
        <div className="formatter-container">
            <div className="pane input-pane">
                <div className="pane-header">
                    <h2>Transcription (Raw)</h2>
                    <span className="char-count">{inputText.length} chars</span>
                </div>
                <textarea
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Paste your raw transcript here..."
                    disabled={isProcessing}
                />
            </div>

            <div className="controls-pane">
                <div className="settings-group">
                    <label>Target Length</label>
                    <input
                        type="number"
                        value={targetLength}
                        onChange={(e) => setTargetLength(Number(e.target.value))}
                        step={100}
                    />
                    <span className="unit">chars (±300)</span>
                </div>

                <div className="settings-group">
                    <label>Line Breaking</label>
                    <select
                        value={lineLength}
                        onChange={(e) => setLineLength(e.target.value as 'normal' | 'short' | 'very_short')}
                    >
                        <option value="normal">Natural (Paragraphs)</option>
                        <option value="short">Short (20-25 chars)</option>
                        <option value="very_short">Very Short (10-15 chars)</option>
                    </select>
                </div>

                <button
                    className="btn-primary"
                    onClick={handleFormat}
                    disabled={isProcessing || !inputText}
                >
                    {isProcessing ? (statusMessage || 'Formatting...') : 'Format Text'}
                </button>

                <div className="divider"></div>

                <button
                    className="btn-secondary"
                    onClick={copyToClipboard}
                    disabled={!outputText}
                >
                    Copy Result
                </button>

                <button
                    className="btn-danger"
                    onClick={handleClear}
                >
                    Clear All
                </button>
            </div>

            <div className="pane output-pane">
                <div className="pane-header">
                    <h2>Formatted for note</h2>
                    <span className="char-count">{outputText.length} chars</span>
                </div>
                <textarea
                    value={outputText}
                    readOnly
                    placeholder="Formatted text will appear here..."
                />
            </div>
        </div>
    );
}
