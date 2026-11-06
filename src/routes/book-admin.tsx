import {createFileRoute,redirect} from '@tanstack/react-router';
export const Route=createFileRoute('/book-admin')({beforeLoad:()=>{throw redirect({to:'/admin/books',replace:true});}});
