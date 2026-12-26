/** A part's own class, and beside it the one it is given: as words, or as a function of the part's state, as Base UI takes them. */
export const classes = <State>(own: string, given: string | ((state: State) => string | undefined) | undefined) =>
  typeof given === "function" ? (state: State) => beside(own, given(state)) : beside(own, given);

const beside = (own: string, given: string | undefined) => (given ? `${own} ${given}` : own);
