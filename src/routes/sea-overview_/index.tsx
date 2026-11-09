import { createFileRoute, redirect } from '@tanstack/react-router';
export const Route=createFileRoute('/sea-overview_/')({beforeLoad:()=>{throw redirect({to:'/sea/overview',replace:true});}});