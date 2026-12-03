import { Image } from 'react-native';
import { websiteIconImages } from './website-icon-images';
import type { WebsiteIconName } from './website-icon-data';
export type WebsiteIconProps={name:WebsiteIconName;size?:number;color?:string};
export function WebsiteIcon({name,size=22,color='#00a6a5'}:WebsiteIconProps){
 return <Image source={websiteIconImages[name]} accessible={false} accessibilityElementsHidden importantForAccessibility="no" resizeMode="contain" style={{width:size,height:size,tintColor:color,flexShrink:0}}/>;
}
