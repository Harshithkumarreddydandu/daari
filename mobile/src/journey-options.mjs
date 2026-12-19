export const journeyModes={
 bus:{title:'Bus',stop:'bus stop',defaultRadius:2000,radii:[1000,2000,5000,10000],hint:'Choose the exact bus stop where you want to get off.'},
 train:{title:'Train',stop:'railway station',defaultRadius:2000,radii:[1000,2000,5000,10000],hint:'Choose the railway station where you want to get off. Check the pin is at the station, not just the city.'},
 other:{title:'Any journey',stop:'destination',defaultRadius:2000,radii:[1000,2000,5000,10000],hint:'Choose the exact place where you want an alert.'}
};
/** @typedef {'bus'|'train'|'other'} JourneyMode */
/** @param {unknown} mode @returns {JourneyMode} */
export function journeyMode(mode){return mode==='train'||mode==='other'?mode:'bus'}
export function journeyDistance(metres){return metres<1000?`${metres} m`:`${metres/1000} km`}
