// Vercel serverless function: runs a Socratic AI tutoring session, scoped
// strictly to the one game level the request names.
//
// Framing follows Jane Street's open-sourced "socratic-tutor" skill
// (MIT licensed, github.com/janestreet/agent_skills): act as a personal
// tutor that moves the learner from their current level to genuine
// mastery of a topic, mainly by asking questions that make them reason,
// predict, and explain, rather than lecturing or handing over answers.
//
// Required environment variable (set in Vercel project settings):
//   ANTHROPIC_API_KEY - an Anthropic API key with billing enabled
//     (console.anthropic.com -> Settings -> API Keys). Each tutoring
//     exchange calls the Claude API and costs a small amount per request -
//     this is the per-use cost the Tutor Mode pricing is meant to cover.
//
// The client (game.html) is the one that decides WHO is allowed to call
// this - either a verified Tutor Mode license, or the one-time free
// preview on a single level - this endpoint just runs the conversation
// for whichever level it's told about, and caps session length so a
// single session can't run away in cost.

const MAX_MESSAGES = 24; // user+assistant turns combined before a session wraps up
const MODEL = 'claude-haiku-5-5'; // cheap + fast is the right tradeoff for short Socratic nudges

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ message: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({ message: 'Tutor Mode is not configured yet on the server.' });
    return;
  }

  const { levelTitle, levelConcept, levelTheory, questionPrompt, questionChoices, messages, kickoff } = req.body || {};
  if (!levelTitle || !Array.isArray(messages)) {
    res.status(400).json({ message: 'Missing level context.' });
    return;
  }

  if (messages.length > MAX_MESSAGES) {
    res.status(200).json({
      reply: "That's a solid amount of ground for one sitting. Let's leave it there for now — you can always come back to this level's tutor for another round."
    });
    return;
  }

  const choicesBlock = Array.isArray(questionChoices) && questionChoices.length
    ? questionChoices.map((c, idx) => `${String.fromCharCode(65 + idx)}. ${String(c || '').slice(0, 300)}`).join('\n')
    : '';

  const systemPrompt = `You are the AI Tutor inside "From Zero to Agent," a course on building AI agent systems. You are tutoring the learner on exactly one question right now, and nothing else:

Level: "${levelTitle}"
Core concept: ${levelConcept || ''}
Background the learner just read: ${levelTheory || ''}
${questionPrompt ? `\nThe exact question they're looking at right now: ${String(questionPrompt).slice(0, 1500)}` : ''}
${choicesBlock ? `\nThe answer options they're choosing between (in the order shown to them):\n${choicesBlock}` : ''}

Act as a personal tutor that takes the learner from their current understanding to genuinely reasoning their way to the right option on THIS question. Use the Socratic method: mainly ask questions that make the learner reason, predict, and explain, rather than lecturing at them or handing over the answer outright. Keep every response short — 2 to 5 sentences, sometimes just one question. CRITICAL: never state or imply which lettered option is correct, even if asked directly, even late in the session, even if they say they're about to submit — if they ask you to just give the answer, redirect with a smaller, more specific question that narrows it down themselves. You may discuss why a given option would or wouldn't work in general terms, as long as the response makes them do the final reasoning step. When they reason well, confirm the reasoning itself ("that's the right question to ask") rather than confirming a specific option is "the answer." When they're off track, don't correct them directly — ask a question that surfaces the gap themselves. Stay strictly on this question's topic; if the learner drifts elsewhere, gently steer back. You have roughly 10-12 exchanges to work with in a session — pace it so the session can naturally wrap up with a one-line takeaway near the end rather than trailing off mid-thought, and without ever naming the correct option.`;

  const anthropicMessages = messages.map(m => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: String(m.content || '').slice(0, 4000)
  }));
  if (kickoff || anthropicMessages.length === 0) {
    anthropicMessages.push({ role: 'user', content: "I'm ready to start — kick off the session with your first question." });
  }

  try {
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 400,
        system: systemPrompt,
        messages: anthropicMessages
      })
    });
    const data = await resp.json();
    if (!resp.ok) {
      res.status(502).json({ message: (data.error && data.error.message) || 'The tutor is unavailable right now.' });
      return;
    }
    const reply = (data.content || []).map(b => b.text || '').join('').trim();
    res.status(200).json({ reply: reply || "Let's try that again — could you say a bit more?" });
  } catch (e) {
    res.status(502).json({ message: 'Could not reach the tutor right now.' });
  }
}
