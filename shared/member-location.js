import callingCodes from './country-calling-codes.json' with {type:'json'};
import india from './india-profile-locations.json' with {type:'json'};

export const indiaStates=india.states;
export const otherCity='__other__';
export const profileCountries=Object.keys(callingCodes);

const countryNames=new Intl.DisplayNames(['en-IN'],{type:'region'});
export const profileCountryName=country=>country&&profileCountries.includes(country)?countryNames.of(country):'';
