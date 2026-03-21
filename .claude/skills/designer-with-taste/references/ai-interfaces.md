---
# AI-Powered Interface Design — Full Reference

Design guidance for interfaces that use AI, ML models, streaming text, and generative features.
Read SKILL.md first for the quick reference.

---

## STREAMING TEXT DISPLAY

**Sources**: OpenAI ChatGPT, Anthropic Claude, Vercel AI SDK, Google Gemini

When AI generates text in real-time, the display must feel natural and readable:

### Token-by-Token Rendering
- Render tokens as they arrive — do not buffer entire sentences
- Use a blinking cursor at the insertion point (CSS animation, not JS interval)
- Smooth scroll the container to keep the latest text visible
- Allow the user to scroll up without being snapped back down
- Show a "scroll to bottom" button when the user has scrolled away

```css
.ai-cursor {
  display: inline-block;
  width: 2px;
  height: 1.2em;
  background: var(--accent);
  margin-left: 2px;
  vertical-align: text-bottom;
  animation: blink 1s step-end infinite;
}
@keyframes blink {
  50% { opacity: 0; }
}
```

### Markdown Rendering During Streaming
- Parse and render markdown incrementally (not after completion)
- Code blocks: show the opening fence immediately, render syntax highlighting on close
- Tables: render as rows arrive, not after the full table is received
- Handle partial markdown gracefully — an unclosed bold `**` should not break layout

### Stop Button
- Always show a stop/cancel button during generation
- Place it where the send button was (same position, easy to hit)
- Stopping should preserve all text generated so far
- After stopping, show "Stopped generating" status briefly

---

## LOADING STATES FOR AI

**Sources**: Nielsen Norman Group, Vercel, Linear

AI operations are slow (1-30+ seconds). The loading pattern depends on the expected wait:

| Wait Time | Pattern | Example |
|-----------|---------|---------|
| < 2s | Spinner or subtle pulse | Inline suggestion, autocomplete |
| 2-10s | Typing indicator + status text | Chat response, short generation |
| 10-30s | Progress steps + skeleton | Document analysis, image generation |
| 30s+ | Background task + notification | Batch processing, training |

### Typing Indicator
Three animated dots, placed where the response will appear:
```css
.typing-indicator {
  display: flex;
  gap: 4px;
  padding: 12px 16px;
}
.typing-indicator span {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--text-3);
  animation: typing-bounce 1.4s ease-in-out infinite;
}
.typing-indicator span:nth-child(2) { animation-delay: 0.2s; }
.typing-indicator span:nth-child(3) { animation-delay: 0.4s; }
@keyframes typing-bounce {
  0%, 60%, 100% { transform: translateY(0); }
  30% { transform: translateY(-6px); }
}
```

### Status Text During Wait
Show what the AI is doing — not "Loading..." but specific steps:
- "Reading your document..."
- "Analyzing 3 images..."
- "Searching knowledge base..."
- "Generating response..."

This reduces perceived wait time by 30-40% (Nielsen Norman Group).

---

## CONFIDENCE VISUALIZATION

**Sources**: Google PAIR, Microsoft HAX Toolkit, Apple ML Guidelines

When AI provides scores, predictions, or classifications:

### Numeric Confidence
- Show as percentage or fraction, not raw float (0.87 → 87%)
- Use color coding: green (>80%), amber (50-80%), red (<50%)
- Pair with a progress bar or gauge for scannability
- Always label what the score means: "87% confident this is a cat"

### Uncertainty Communication
- **High confidence:** Present as a statement — "This is a residential property"
- **Medium confidence:** Add hedging — "This appears to be a residential property"
- **Low confidence:** Present as suggestion — "This might be a residential property — please verify"

### Visual Indicators
```css
.confidence-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 0.8125rem;
  font-weight: 500;
}
.confidence-high { background: var(--success-subtle); color: var(--success); }
.confidence-medium { background: var(--warning-subtle); color: var(--warning); }
.confidence-low { background: var(--error-subtle); color: var(--error); }
```

Never show raw model logits, probabilities, or loss values to end users.

---

## PROMPT INPUT DESIGN

**Sources**: OpenAI, Anthropic, Midjourney, Notion AI

The prompt input is the most important element in an AI interface:

### Text Area
- Use a textarea, not a single-line input (multi-line prompts are common)
- Auto-resize vertically as the user types (up to a max height)
- Support Shift+Enter for newlines, Enter to submit
- Show character/token count if there is a limit
- Placeholder text should be an example prompt, not "Type here..."

### Suggestions and Examples
- Show 2-4 example prompts as clickable chips below the input
- Rotate examples to show breadth of capability
- After first use, replace with contextual suggestions based on conversation

### Constraints Display
- If the AI has limits (token count, file types, knowledge cutoff), show them
  near the input, not buried in docs
- Use a subtle info bar: "Claude knows about events up to early 2025"

### Attachments
- Support drag-and-drop for files/images
- Show thumbnails for attached images
- Display file name + size for documents
- Allow removal of attachments before sending

---

## CONVERSATION UI PATTERNS

**Sources**: iMessage, Slack, Discord, ChatGPT, Claude

### Message Bubbles
- User messages: right-aligned, accent background, white text
- AI messages: left-aligned, surface background, normal text color
- Use gentle rounding (12-16px), not sharp corners
- Max width 75-80% of container to prevent wall-of-text feel

### Message Threading
- For multi-turn conversations, maintain clear visual separation
- Timestamp every few messages (relative time: "2 min ago")
- Group consecutive messages from the same sender (reduce avatar repetition)

### Context Window Awareness
- If the conversation is approaching token limits, warn the user
- Offer "Start new conversation" or "Summarize and continue"
- Show which messages are still in context (subtle fade for out-of-context messages)

### Code Blocks in Chat
- Syntax-highlighted with language label
- Copy button (top-right corner of code block)
- Line numbers for blocks > 5 lines
- Horizontal scroll, never wrap code

---

## ERROR STATES FOR AI FAILURES

**Sources**: Google PAIR, Apple ML Guidelines, Anthropic

AI fails differently than traditional software. Design for each failure mode:

| Failure | User Message | Action |
|---------|-------------|--------|
| Timeout | "This is taking longer than expected" | Retry button + "Try a simpler prompt" |
| Rate limit | "Too many requests — please wait 30s" | Countdown timer + auto-retry |
| Content filter | "I cannot help with that request" | Explain what to change, link to guidelines |
| Model error | "Something went wrong" | Retry button + "If this persists, try later" |
| Context overflow | "This conversation is too long" | "Start new" + "Summarize & continue" |
| Network | "Connection lost" | Auto-retry with backoff, show status |

### Error Design Rules
- Never show raw error codes or stack traces
- Always provide an action the user can take
- Preserve the user's input — never lose their prompt on error
- Auto-retry transient errors (network, 500s) up to 3 times before showing error
- Show the error inline (where the response would be), not as a toast/modal

---

## LATENCY MANAGEMENT

**Sources**: Vercel AI SDK, Optimistic UI patterns

### Optimistic UI
- Show the user's message in the chat immediately (before API call)
- Start the typing indicator before the first token arrives
- For known operations (summarize, translate), show a skeleton of expected output shape

### Progressive Rendering
- Render the first token as fast as possible — perceived latency = time to first token
- Stream structured data (JSON) and render incrementally
- For image generation, show a blur-up preview or progress percentage

### Cancellation
- Every AI operation must be cancellable
- Cancel should be instant — don't wait for the API to acknowledge
- Clean up partial results gracefully (keep what was generated, or discard fully)

### Stale Response Handling
- If the user sends a new message while AI is responding, cancel the old response
- Mark superseded responses visually (gray out) or remove them

---

## ATTRIBUTION AND CITATION DISPLAY

**Sources**: Perplexity, Bing Chat, Google SGE

When AI references sources:

### Inline Citations
- Use superscript numbered references: "The property was built in 1985 [1]"
- Link citations to a source panel or footnote section
- Show source preview on hover (title, URL, snippet)

### Source Panel
- List sources with favicons, titles, and one-line snippets
- Group by type (web, document, database)
- Mark which sources were most influential in the response

### Design Rules
- Citations must be clearly distinct from AI-generated text
- Never hide attribution behind a click — show source count inline
- If the AI is unsure about a source, indicate uncertainty

---

## AI VS HUMAN CONTENT DISTINCTION

**Sources**: EU AI Act, Google PAIR, Anthropic usage policy

Users must always know whether content was generated by AI or written by a human:

### Visual Differentiation
- AI-generated content gets a subtle indicator: sparkle icon, "AI" badge, or distinct background
- The indicator should be persistent, not dismissible
- Don't make the indicator so prominent it distracts from the content

### Labeling Patterns
```
✨ AI-generated    — for content blocks
🤖 AI response     — for chat messages
"Generated by AI"  — for reports/documents
"AI suggestion"    — for autocomplete/inline suggestions
```

### Editing AI Content
- When a user edits AI-generated text, remove the AI indicator
- Track edit history: "Generated by AI, edited by user"
- For collaborative editing, show AI and human contributions differently

---

## PROGRESSIVE DISCLOSURE OF AI CAPABILITIES

**Sources**: Apple HIG, Don Norman, onboarding research

Don't dump all AI features on the user at once:

### Onboarding
1. **First use:** Show one core capability with an example prompt
2. **After 3 uses:** Introduce a second capability via contextual tip
3. **After 10 uses:** Unlock advanced features (custom instructions, system prompts)
4. **Power users:** Expose API access, fine-tuning, batch operations

### Contextual Feature Discovery
- Show relevant capabilities based on what the user is doing
- "You can also ask me to analyze images" — shown when user is in a visual context
- Use coach marks sparingly (max 1 per session)

---

## GUARDRAILS UX

**Sources**: Anthropic, OpenAI, Google Responsible AI

### Content Warnings
- If AI output may contain sensitive content, show a collapsible warning above it
- Warning should be specific: "This response discusses medical symptoms" not "Content warning"
- Let users expand at their discretion — don't block the content entirely

### Disclaimer Placement
- Place disclaimers near the input, not after the output (too late by then)
- Keep them short: "AI can make mistakes. Verify important information."
- Don't repeat the disclaimer on every message — once per session is enough

### Feedback Mechanisms
- Thumbs up/down on every AI response (minimal friction)
- "Regenerate" button for unsatisfactory responses
- "Report" for harmful content (separate from thumbs down)
- Optional text feedback field (expandable, not mandatory)

```
┌─────────────────────────────────┐
│ AI Response text here...        │
│                                 │
│ ┌───┐ ┌───┐ ┌────┐ ┌────────┐  │
│ │ 👍│ │ 👎│ │ 🔄 │ │ Copy   │  │
│ └───┘ └───┘ └────┘ └────────┘  │
└─────────────────────────────────┘
```

---

## TOKEN AND COST AWARENESS

When AI usage has costs or limits:

- Show remaining tokens/credits in the UI (header or settings, not every message)
- Warn before expensive operations: "This will analyze 50 pages (~2,000 tokens)"
- After hitting a limit, show clear upgrade path or wait time
- Never surprise the user with a cost after the fact

---

## RESPONSIBLE AI DESIGN PATTERNS

### Transparency
- Explain what the model can and cannot do
- Show when the model is uncertain (see Confidence section)
- Log AI interactions for user review (conversation history)

### Control
- Let users set tone, length, and style preferences
- Provide system prompt / custom instructions for power users
- Allow users to delete their conversation history

### Accountability
- Every AI decision that affects users should be reviewable
- Provide human escalation paths for high-stakes decisions
- Maintain audit trails for regulated industries
