import {pages} from '@/lib/routes'
import {origin} from '@/lib/catalog'
export default function sitemap(){return Array.from(pages.keys(),p=>({url:origin+'/'+(p?p+'/':'')}))}
