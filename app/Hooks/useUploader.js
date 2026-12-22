'use client'
import { AUTH, STORAGE } from '@/Firebase';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

// Files go in a folder named after their owner, which is what storage.rules checks.
export async function useUploader(file, folder) {
    const storageRef = ref(STORAGE, `images/${AUTH.currentUser?.uid}/${folder}/${file?.name}`);
    await uploadBytesResumable(storageRef, file);
    return getDownloadURL(storageRef);
}
