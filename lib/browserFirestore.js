// What '#firestore' means in the browser (see "imports" in package.json): the
// visitor's own login, held to the database's access rules. On the server the
// same import is lib/serverFirestore.js.
export { db } from '@/lib/firebase';
export {
  addDoc, arrayRemove, arrayUnion, collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, increment,
  limit, orderBy, query, serverTimestamp, setDoc, startAfter, updateDoc, where
} from 'firebase/firestore';
