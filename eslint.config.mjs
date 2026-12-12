import next from 'eslint-config-next/core-web-vitals'
import ts from 'eslint-config-next/typescript'
import {defineConfig,globalIgnores} from 'eslint/config'
export default defineConfig([...next,...ts,globalIgnores(['work/**','outputs/**','public/**','generated/**']),{rules:{
'@next/next/no-html-link-for-pages':'off','@next/next/no-img-element':'off','react-hooks/set-state-in-effect':'off'
}}])
