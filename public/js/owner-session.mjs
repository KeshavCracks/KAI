export const authFetch=(url,settings)=>fetch(url,settings);
export const logoutOwner=()=>Promise.resolve(new Response(null,{status:204}));
