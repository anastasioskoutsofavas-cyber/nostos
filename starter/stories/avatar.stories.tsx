import { Avatar } from "../src/avatar/Avatar";

const ada = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><path fill="#c9d6c3" d="M0 0h36v36H0z"/><path fill="#4a3b32" d="M10 15a8 8 0 0 1 16 0v7H10z"/><circle cx="18" cy="16" r="6" fill="#e8bd9c"/><path fill="#38597a" d="M6 36c0-8 5-11 12-11s12 3 12 11z"/></svg>')}`;

export default { title: "Showing/Avatar" };
export const Letters = () => <Avatar name="Ada Lovelace" />;
export const Picture = () => <Avatar name="Ada Lovelace" src={ada} />;
