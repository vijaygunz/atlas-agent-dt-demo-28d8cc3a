import { createFileRoute,redirect } from '@tanstack/react-router';
export const Route=createFileRoute('/sea/pipeline-role-fill')({beforeLoad:()=>{throw redirect({to:'/sea/pipeline',replace:true});}});
