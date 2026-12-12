import {handle} from '@/server/api'
export const runtime='nodejs'
export async function POST(request:Request){return handle(request,'personalize')}
