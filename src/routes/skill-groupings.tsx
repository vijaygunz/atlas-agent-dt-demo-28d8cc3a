import {createFileRoute,redirect} from '@tanstack/react-router';
export const Route=createFileRoute('/skill-groupings')({beforeLoad:()=>{throw redirect({to:'/admin/$page',params:{page:'skill-groupings'},replace:true});}});
