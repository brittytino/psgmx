export type InterviewKind = 'technical' | 'hr' | 'project'
export interface InterviewQuestion { topic: string; question: string; look: string }

export const INTERVIEW_KINDS: Record<InterviewKind, { name: string; about: string }> = {
  technical: { name: 'Technical', about: 'Databases, programming, operating systems, networks' },
  hr: { name: 'HR', about: 'About you, your strengths and how you work with others' },
  project: { name: 'Project', about: 'What you built, and why you built it that way' },
}

/** Common first-job questions. `look` tells the interviewer, and whoever prepares alone, what a good answer has. */
export const INTERVIEW_QUESTIONS: Record<InterviewKind, InterviewQuestion[]> = {
  hr: [
    { topic: 'About you', question: 'Tell me about yourself.', look: 'About one minute. Who you are now, one or two things you did that fit this job, and why you are here. Not the whole resume read aloud.' },
    { topic: 'About you', question: 'What is your biggest strength? Give an example.', look: 'One strength that matters for the job, and a real situation that proves it.' },
    { topic: 'About you', question: 'What is a weakness of yours?', look: 'A true one that does not rule out the job, and what they already do about it. “I work too hard” is not an answer.' },
    { topic: 'Motivation', question: 'Why do you want to join us?', look: 'Something specific about this company, such as a product, its technology or how it trains people, linked to what the person wants to learn.' },
    { topic: 'Motivation', question: 'Where do you see yourself in five years?', look: 'A direction rather than a title, and a link to this role. Honest about what is still open.' },
    { topic: 'Motivation', question: 'Why should we choose you?', look: 'Two or three points that match the job, each with a short proof.' },
    { topic: 'Working together', question: 'Tell me about a conflict in a team. What did you do?', look: 'Situation, what they did themselves, the result. They speak fairly about the other person.' },
    { topic: 'Working together', question: 'Describe a time you led something.', look: 'What the goal was, how they shared the work, what came out. It can be a small event or a class project.' },
    { topic: 'Pressure', question: 'Tell me about a time you failed.', look: 'A real failure, no blaming, and what they do differently since then.' },
    { topic: 'Pressure', question: 'You have two deadlines on the same day. What do you do?', look: 'They find out which one matters more, talk to people early, and make a plan. Not only “I work all night”.' },
    { topic: 'Pressure', question: 'Your marks dropped in one semester. Why?', look: 'A short, honest reason without excuses, and what got better afterwards.' },
    { topic: 'Practical', question: 'Are you willing to move to another city or work in shifts?', look: 'A clear and true answer. If there are limits, they say so politely now, not after the offer.' },
    { topic: 'Practical', question: 'What pay do you expect?', look: 'They know what the company offers graduates and stay calm. For campus roles the pay is usually fixed.' },
    { topic: 'Practical', question: 'Do you have any questions for us?', look: 'Always yes. For example about the first months, the team or the training. Not first about holidays.' },
  ],
  project: [
    { topic: 'Overview', question: 'Explain your main project in one minute to someone who is not a programmer.', look: 'Which problem, for whom, what it does. No list of technologies in the first sentence.' },
    { topic: 'Overview', question: 'What exactly was your part?', look: '“I” instead of “we”. Clear about what others did.' },
    { topic: 'Decisions', question: 'Why did you choose this database or framework? What else did you look at?', look: 'A reason that fits the project, and one disadvantage. “Everyone uses it” is weak but honest; ask what it cost them.' },
    { topic: 'Decisions', question: 'Draw the parts of your system and follow one request through them.', look: 'They know every step, from the screen to the database and back.' },
    { topic: 'Problems', question: 'What was the hardest bug, and how did you find it?', look: 'How they narrowed it down: reading logs, making it happen again, testing one idea at a time.' },
    { topic: 'Problems', question: 'What happens when two people save the same thing at the same time?', look: 'They have thought about it, or think aloud now: transactions, locks, version numbers, last one wins.' },
    { topic: 'Quality', question: 'How did you test it? How would someone else know it works?', look: 'More than “I clicked through it”: some tests, example data, someone else trying it.' },
    { topic: 'Quality', question: 'How do you keep the data of your users safe?', look: 'Hashed passwords or no passwords, checks on the server and not only on the screen, no secrets in the code.' },
    { topic: 'Next', question: 'If ten thousand people used it tomorrow, what would break first?', look: 'A sensible guess with a reason, such as a slow query without an index, and a first step to fix it.' },
    { topic: 'Next', question: 'What would you do differently if you started again?', look: 'One or two concrete things they learned.' },
  ],
  technical: [
    { topic: 'Databases', question: 'What is normalisation? Take a table of students and courses to third normal form.', look: '1NF: single values. 2NF: no part of a key decides a column. 3NF: no column depends on another non-key column. They end with students, courses and enrolments.' },
    { topic: 'Databases', question: 'What is the difference between INNER JOIN and LEFT JOIN?', look: 'INNER keeps only matching rows. LEFT keeps every row of the left table and fills the gaps with NULL. A small example helps.' },
    { topic: 'Databases', question: 'Write a query for the second highest salary.', look: 'For example the highest salary below the maximum, or DENSE_RANK. Ask what happens when two people share the highest salary.' },
    { topic: 'Databases', question: 'What is an index? When does it make things slower?', look: 'A sorted structure, usually a B-tree, that finds rows without reading the whole table. Each insert and update has to maintain it, and it takes space.' },
    { topic: 'Databases', question: 'What do the letters in ACID mean?', look: 'Atomic, consistent, isolated, durable. A money transfer is a good example.' },
    { topic: 'Databases', question: 'What is the difference between WHERE and HAVING?', look: 'WHERE filters rows before grouping, HAVING filters groups afterwards and can use COUNT or SUM.' },
    { topic: 'Object orientation', question: 'Explain the four ideas of object orientation with one example.', look: 'Encapsulation, abstraction, inheritance, polymorphism. An example they made up, not one they learned by heart.' },
    { topic: 'Object orientation', question: 'What is the difference between overloading and overriding?', look: 'Overloading: same name, different parameters, chosen when compiling. Overriding: a subclass replaces a method, chosen when running.' },
    { topic: 'Object orientation', question: 'Abstract class or interface: when do you use which?', look: 'An interface is a promise that unrelated classes can make. An abstract class shares state and code between related ones.' },
    { topic: 'Data structures', question: 'Array or linked list: compare access, insert and memory.', look: 'Array: direct access, slow insert in the middle, close together in memory. Linked list: access step by step, cheap insert at a known place, extra memory for links.' },
    { topic: 'Data structures', question: 'How does a hash map work? What happens on a collision?', look: 'A hash picks the bucket. Collisions go into a list or tree in the bucket, or to the next free place. Average O(1), worst case O(n).' },
    { topic: 'Data structures', question: 'Find whether a linked list has a loop.', look: 'A slow and a fast pointer that meet, O(n) time and no extra memory. A set of seen nodes also works but needs memory.' },
    { topic: 'Data structures', question: 'Check whether the brackets in a text are balanced. Talk while you write.', look: 'A stack. Watch for an empty stack on a closing bracket and leftovers at the end. Do they test their own code with an example?' },
    { topic: 'Data structures', question: 'Which sorting algorithm would you use, and what does it cost?', look: 'Merge sort: always O(n log n) with extra memory. Quicksort: O(n log n) on average, O(n²) at worst. Nearly sorted: insertion sort is fine.' },
    { topic: 'Operating systems', question: 'What is the difference between a process and a thread?', look: 'A process has its own memory; threads of one process share it. Threads are cheaper but need care with shared data.' },
    { topic: 'Operating systems', question: 'What is a deadlock? How can you prevent it?', look: 'Each waits for something the other holds. Four conditions: mutual exclusion, hold and wait, no preemption, circular wait. Always locking in the same order breaks the circle.' },
    { topic: 'Operating systems', question: 'What is virtual memory?', look: 'Each process sees its own address space, mapped to real memory in pages. Pages that are not in use can go to disk. Too much of that is called thrashing.' },
    { topic: 'Networks', question: 'What happens when you type an address into a browser and press Enter?', look: 'DNS, TCP connection, TLS, HTTP request, the server answers, the browser draws the page. As much depth as they can at each step.' },
    { topic: 'Networks', question: 'TCP or UDP: what is the difference, and who uses which?', look: 'TCP: connection, order, resends. UDP: no guarantees, less delay. Web pages use TCP (HTTP/3 uses QUIC on UDP); calls and games often use UDP.' },
    { topic: 'Networks', question: 'What is the difference between HTTP and HTTPS?', look: 'HTTPS is HTTP over TLS: encrypted, protected against changes, and the certificate shows which server it is.' },
    { topic: 'Web', question: 'What is a REST API? What do GET, POST, PUT and DELETE do?', look: 'Addresses for things, methods for actions. GET changes nothing, repeating PUT and DELETE has the same effect, POST usually creates. Status codes are a plus.' },
    { topic: 'Web', question: 'What is SQL injection, and how do you stop it?', look: 'Input becomes part of the query. Prepared statements with parameters stop it; removing quotes by hand is not enough.' },
    { topic: 'Programming', question: 'Find the first letter in a word that appears only once.', look: 'Count the letters first, then go through the word again: O(n). Do they ask about capital letters and an empty word?' },
    { topic: 'Programming', question: 'What does git merge do, and what do you do on a conflict?', look: 'It joins two histories. On a conflict: read both sides, decide, test, commit. Asking the other person is a good answer.' },
  ],
}

/** A set for one interview: spread over the topics, and the same for both people. */
export function questionsFor(kind: InterviewKind, seed: string, count = 8): InterviewQuestion[] {
  let state = 7
  for (const character of seed) state = (Math.imul(state, 31) + character.charCodeAt(0)) >>> 0
  const next = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296 }
  const topics = new Map<string, Array<{ entry: InterviewQuestion; order: number }>>()
  for (const entry of INTERVIEW_QUESTIONS[kind]) topics.set(entry.topic, [...(topics.get(entry.topic) ?? []), { entry, order: next() }])
  const queues = [...topics.values()].map((queue) => queue.sort((a, b) => a.order - b.order).map(({ entry }) => entry))
  const picked: InterviewQuestion[] = []
  while (picked.length < count && queues.some((queue) => queue.length)) {
    for (const queue of queues) if (queue.length && picked.length < count) picked.push(queue.shift()!)
  }
  return [...topics.keys()].flatMap((topic) => picked.filter((entry) => entry.topic === topic))
}
