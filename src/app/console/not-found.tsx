import { ConsoleNotFoundBody } from "./not-found-body";

/**
 * 控制台内的 404：留在框架里（侧边栏 + 顶栏还在），
 * 而不是把整页替换成根级 404 让用户失去导航。
 */
export default function ConsoleNotFound() {
  return <ConsoleNotFoundBody />;
}
