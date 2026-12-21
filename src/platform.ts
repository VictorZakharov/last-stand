// Defined only by the optional player config. An SDK global or a query string cannot switch builds.
export const patchBuild = import.meta.env.PATCH_BUILD === 'true';
