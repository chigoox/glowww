// The browser's database functions over the fake database. Reads only: a test
// fails if browser code tries to write something the server should be writing.
let database;
const refuse = (name) => () => { throw new Error(`the browser called ${name}()`); };
const view = (d) => ({ id: d.id, exists: () => d.exists, data: () => d.data() });

module.exports = {
  use: (db) => { database = db; },
  doc: (_, ...path) => database.doc(path.join('/')),
  getDoc: async (ref) => view(await ref.get()),
  onSnapshot: (ref, next) => { ref.get().then((d) => next(view(d))); return () => {}; },
  collection: refuse('collection'), query: refuse('query'), where: refuse('where'), getDocs: refuse('getDocs'),
  setDoc: refuse('setDoc'), updateDoc: refuse('updateDoc'), deleteDoc: refuse('deleteDoc')
};
