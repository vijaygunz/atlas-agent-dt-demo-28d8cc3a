import {createFileRoute,redirect} from '@tanstack/react-router';
export const Route=createFileRoute('/book-admin')({beforeLoad:()=>{throw redirect({to:'/admin/$page',params:{page:'books'},replace:true});}});
