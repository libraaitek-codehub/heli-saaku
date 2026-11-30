// The test voices' scripts: plain data, so the browser (js/personas.js) and
// the tests (test/personas.test.js) use the same lines.

// Each test voice: a name, a language and the sentences they say, in order.
// Ravi and Sunita answer the details first (name and gender, father's or
// husband's name, 60+?, armed forces?, mobile number: skipped, where they
// live), then the problem, then "complained before?" and "anything else?".
// Kamala starts with a live wire, so her details come after. The lines must
// match the questions exactly: test/personas.test.js plays each one to FILED.
export const PERSONAS = [
  { name: 'p1name', lang: 'kn', about: 'p1about', lines: ['Nanna hesaru Ravi, gandu', 'Ramesh', 'illa', 'illa', 'beda', 'ade area', 'Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide', 'Ganesha temple hatra', 'bus stop', 'beda', 'illa', 'illa', 'Three weeks, not two', 'haan, file it'] },
  { name: 'p2name', lang: 'ta', about: 'p2about', lines: ['மின் கம்பி சாலையில் விழுந்திருக்கு, கரண்ட் வருது', 'ISKCON கோயில் பக்கத்துல', 'என் பெயர் கமலா, பெண்', 'முருகன்', 'ஆம்', 'இல்லை', 'வேண்டாம்', 'இல்லை', 'ஆம்'] },
  { name: 'p3name', lang: 'hi', about: 'p3about', lines: ['Mera naam Sunita hai, mahila', 'Rajesh', 'nahi', 'nahi', 'chhodo', 'wahi ilaaka', 'Navrang ke paas kachra gaadi ek hafte se nahi aayi', 'chhodo', 'nahi', 'bas', 'haan'] },
];
