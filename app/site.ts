const configured=process.env.SITE_URL
export const site=configured?new URL(configured).origin:process.env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL:'http://127.0.0.1:3030'
export const published=!!configured&&site.startsWith('https://')&&process.env.VERCEL_ENV!=='preview'
export const title='Union Tower — Dubai Marina | Interactive Residences'
export const description='Explore 24 floors of Union Tower, a Dubai Marina concept. Compare residences, view floor plans and take 360° room tours.'
