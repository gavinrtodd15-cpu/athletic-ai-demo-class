// Map imports of react / react-dom to the UMD globals loaded from cdnjs.
const R = (window as unknown as { React: typeof import("react") }).React;
export default R;
export const { useState, useEffect, useRef, useMemo, useCallback, useContext, createContext, Fragment } = R;
