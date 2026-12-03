import { websiteIconPaths } from './website-icon-data';
import type { WebsiteIconProps } from './website-icon';
export function WebsiteIcon({name,size=22,color='#00a6a5'}:WebsiteIconProps){
 // Shapes are generated local constants from the website, never remote/user SVG.
 return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{display:'block',flexShrink:0}} dangerouslySetInnerHTML={{__html:websiteIconPaths[name]}}/>;
}
