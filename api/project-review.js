// Vercel serverless function: gives a learner short, specific feedback on
// one answer to one TicketPilot project-block task, so the hands-on
// project doesn't leave them writing into a void with nobody checking
// whether what they wrote actually makes sense.
//
// This is a single-turn reviewer, not a conversation - the frontend calls
// it fresh each time someone clicks "Get feedback", with just that one
// task's context and their current answer.
//
// Required environment variable (same one Tutor Mode uses, set in Vercel
// project settings):
//   ANTHROPIC_API_KEY - an Anthropic API key with billing enabled
//     (console.anthropic.com -> Settings -> API Keys).

const MODEL = 'claude-haiku-5-5'; // cheap + fast is the right tradeoff for a short review
const MAX_ANSWER_CHARS = 3000;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ message: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({ message: 'Feedback is not configured yet on the server.' });
    return;
  }

  const { blockTitle, taskLabel, explain, prompt, answer } = req.body || {};
  if (!blockTitle || !prompt || typeof answer !== 'string') {
    res.status(400).json({ message: 'Missing task context.' });
    return;
  }

  if (!answer.trim()) {
    res.status(200).json({ feedback: "There's nothing here yet - write your answer in first, then ask for feedback." });
    return;
  }

  const systemPrompt = `You are reviewing one answer in a hands-on project exercise, for a course called "From Zero to Agent." The project is TicketPilot (or a standalone exercise using the same ideas) - a running, practical scenario, not an abstract quiz.

Project block: "${blockTitle}"
Task: "${taskLabel || blockTitle}"
What this task is actually testing: ${explain || '(not specified)'}
Instructions given to the learner: ${prompt}

Learner's answer:
"""
${answer.slice(0, MAX_ANSWER_CHARS)}
"""

Give a short, specific review (3-5 sentences): say what's genuinely strong about this answer, and name one concrete thing that's missing, vague, or could be sharper - tied to the actual concept being tested, not generic encouragement. If the answer is already solid, say so plainly and suggest just one way to push it further. Never rewrite their answer for them or give them the "right" answer outright - point at the gap clearly enough that they can fix it themselves. Keep the tone direct and specific, the way a good reviewer would, not effusive.`;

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
        max_tokens: 300,
        system: systemPrompt,
        messages: [{ role: 'user', content: 'Review my answer.' }]
      })
    });
    const data = await resp.json();
    if (!resp.ok) {
      res.status(502).json({ message: (data.error && data.error.message) || 'The reviewer is unavailable right now.' });
      return;
    }
    const feedback = (data.content || []).map(b => b.text || '').join('').trim();
    res.status(200).json({ feedback: feedback || "Couldn't generate feedback for that - try rephrasing your answer a bit." });
  } catch (e) {
    res.status(502).json({ message: 'Could not reach the reviewer right now.' });
  }
}
