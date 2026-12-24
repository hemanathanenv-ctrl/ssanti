const STOP = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'in', 'at', 'to', 'for', 'on', 'with',
  'is', 'are', 'was', 'were', 'this', 'that', 'near', 'by', 'from', 'as',
  'it', 'its', 'be', 'been', 'has', 'have', 'had', 'do', 'does', 'did', 'but',
  'not', 'so', 'up', 'out', 'if', 'about', 'into', 'over', 'after'
]);

function tokenize(text = '') {
  if (typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 2 && !STOP.has(t));
}

function tokens(text = '') {
  return new Set(tokenize(text));
}

function jaccardSimilarity(a, b) {
  const x = tokens(a);
  const y = tokens(b);
  if (!x.size && !y.size) return 0;
  const intersection = [...x].filter(t => y.has(t)).length;
  const union = new Set([...x, ...y]).size;
  return union === 0 ? 0 : intersection / union;
}

function tfidfCosineSimilarity(textA, textB, referenceCorpus = []) {
  const wordsA = tokenize(textA);
  const wordsB = tokenize(textB);
  if (!wordsA.length || !wordsB.length) return 0;

  const docs = [wordsA, wordsB, ...(referenceCorpus.map(t => typeof t === 'string' ? tokenize(t) : t))];
  const totalDocs = docs.length;

  const df = new Map();
  for (const doc of docs) {
    const uniqueTerms = new Set(doc);
    for (const term of uniqueTerms) {
      df.set(term, (df.get(term) || 0) + 1);
    }
  }

  const getTf = (words) => {
    const counts = new Map();
    for (const w of words) counts.set(w, (counts.get(w) || 0) + 1);
    const tf = new Map();
    for (const [w, count] of counts.entries()) {
      tf.set(w, count / words.length);
    }
    return tf;
  };

  const tfA = getTf(wordsA);
  const tfB = getTf(wordsB);
  const vocab = new Set([...tfA.keys(), ...tfB.keys()]);

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (const term of vocab) {
    const docFreq = df.get(term) || 1;
    const idf = Math.log(1 + (totalDocs / (1 + docFreq))) + 1;
    const valA = (tfA.get(term) || 0) * idf;
    const valB = (tfB.get(term) || 0) * idf;

    dotProduct += valA * valB;
    normA += valA * valA;
    normB += valB * valB;
  }

  const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
  return magnitude === 0 ? 0 : Math.min(1, Math.max(0, dotProduct / magnitude));
}

module.exports = {
  STOP,
  tokenize,
  tokens,
  jaccardSimilarity,
  tfidfCosineSimilarity
};
