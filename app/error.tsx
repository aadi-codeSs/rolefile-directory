'use client'
export default function ErrorView({reset}:{reset:()=>void}){return <div className="prose" role="alert"><h1>Rolefile couldn’t load this page.</h1><button className="primary" onClick={reset}>Try again</button> <a className="textlink" href="/">Return to search</a></div>}
