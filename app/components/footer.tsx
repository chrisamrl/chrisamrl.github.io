import { FiArrowUp } from "react-icons/fi";
import { metaData } from "../config";

export default function Footer() {
  return (
    <footer className="site-footer">
      <small>© {new Date().getFullYear()} {metaData.name}</small>
      <a href="#main-content">Back to top <FiArrowUp aria-hidden="true" /></a>
    </footer>
  );
}
