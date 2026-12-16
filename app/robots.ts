import {published,site} from './site'
export default function robots(){
  return published?{rules:{userAgent:'*',allow:'/',disallow:['/api/']},sitemap:site+'/sitemap.xml'}:
    {rules:{userAgent:'*',disallow:'/'}}
}
