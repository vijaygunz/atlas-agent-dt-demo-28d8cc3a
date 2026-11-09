import { createFileRoute, redirect } from '@tanstack/react-router';
export const Route=createFileRoute('/sea-dashboard_/')({beforeLoad:()=>{throw redirect({to:'/sea/dashboard',replace:true});}});