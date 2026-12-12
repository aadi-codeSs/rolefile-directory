import {origin} from '@/lib/catalog'
export default function robots(){return {rules:{userAgent:'*',allow:'/'},sitemap:origin+'/sitemap.xml'}}
