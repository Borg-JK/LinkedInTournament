// lib/firestore.js — the Firestore functions the app uses, from one place.
// Normally these are firebase/firestore's own. In the "Take the tour"
// preview (lib/demo/mode.js) they are the in-memory stand-ins from
// lib/demo/demoFirestore.js, so a visitor without an account can use every
// page with sample data and nothing reaches the real database.
import {
  addDoc as real_addDoc,
  arrayRemove as real_arrayRemove,
  arrayUnion as real_arrayUnion,
  collection as real_collection,
  deleteDoc as real_deleteDoc,
  doc as real_doc,
  documentId as real_documentId,
  endAt as real_endAt,
  getDoc as real_getDoc,
  getDocs as real_getDocs,
  limit as real_limit,
  limitToLast as real_limitToLast,
  onSnapshot as real_onSnapshot,
  orderBy as real_orderBy,
  query as real_query,
  runTransaction as real_runTransaction,
  serverTimestamp as real_serverTimestamp,
  setDoc as real_setDoc,
  startAt as real_startAt,
  updateDoc as real_updateDoc,
  where as real_where,
} from 'firebase/firestore';
import * as demo from './demo/demoFirestore';
import { isDemo } from './demo/mode';

const pick = (real, name) => (...args) => (isDemo() ? demo[name] : real)(...args);

export const addDoc = pick(real_addDoc, 'addDoc');
export const arrayRemove = pick(real_arrayRemove, 'arrayRemove');
export const arrayUnion = pick(real_arrayUnion, 'arrayUnion');
export const collection = pick(real_collection, 'collection');
export const deleteDoc = pick(real_deleteDoc, 'deleteDoc');
export const doc = pick(real_doc, 'doc');
export const documentId = pick(real_documentId, 'documentId');
export const endAt = pick(real_endAt, 'endAt');
export const getDoc = pick(real_getDoc, 'getDoc');
export const getDocs = pick(real_getDocs, 'getDocs');
export const limit = pick(real_limit, 'limit');
export const limitToLast = pick(real_limitToLast, 'limitToLast');
export const onSnapshot = pick(real_onSnapshot, 'onSnapshot');
export const orderBy = pick(real_orderBy, 'orderBy');
export const query = pick(real_query, 'query');
export const runTransaction = pick(real_runTransaction, 'runTransaction');
export const serverTimestamp = pick(real_serverTimestamp, 'serverTimestamp');
export const setDoc = pick(real_setDoc, 'setDoc');
export const startAt = pick(real_startAt, 'startAt');
export const updateDoc = pick(real_updateDoc, 'updateDoc');
export const where = pick(real_where, 'where');
export { Timestamp } from 'firebase/firestore';
