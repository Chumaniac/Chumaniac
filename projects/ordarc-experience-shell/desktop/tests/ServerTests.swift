import Darwin
import Foundation

@main
struct ServerChecks {
  static func main() throws {
    let manager = FileManager.default
    let parent = manager.temporaryDirectory.appendingPathComponent(
      "workspace-http-" + UUID().uuidString
    ).resolvingSymlinksInPath()
    let root = parent.appendingPathComponent("ui")
    try manager.createDirectory(at: root, withIntermediateDirectories: true)
    defer { try? manager.removeItem(at: parent) }
    try Data("synthetic interface".utf8).write(to: root.appendingPathComponent("index.html"))
    try Data("private fixture".utf8).write(to: parent.appendingPathComponent("outside.txt"))
    try manager.createSymbolicLink(
      at: root.appendingPathComponent("linked.txt"),
      withDestinationURL: parent.appendingPathComponent("outside.txt"))
    let server = LocalWebServer(root: root)
    let port = try server.start(port: 0)
    let host = "127.0.0.1:\(port)"
    defer { server.stop() }
    for (method, path, requestHost, status) in [
      ("GET", "/", host, 200), ("HEAD", "/", host, 200),
      ("POST", "/", host, 405), ("GET", "/", "outside.example", 403),
      ("GET", "/../outside.txt", host, 400), ("GET", "/%2e%2e/outside.txt", host, 400),
      ("GET", "/.env", host, 400), ("GET", "/linked.txt", host, 404),
      ("GET", "/missing.js", host, 404), ("GET", "/folder/", host, 404),
    ] {
      precondition(
        server.response(method: method, target: path, host: requestHost).0 == status,
        "HTTP contract failed")
    }
    let head = server.response(method: "HEAD", target: "/", host: host)
    precondition(head.2.isEmpty && head.3 == "synthetic interface".utf8.count)
    let second = LocalWebServer(root: root)
    do {
      _ = try second.start(port: port)
      fatalError("An occupied port was claimed")
    } catch {}
    let complete = DispatchSemaphore(value: 0)
    var received = false
    URLSession.shared.dataTask(with: URL(string: "http://127.0.0.1:\(port)/")!) {
      data, response, error in
      received =
        error == nil && (response as? HTTPURLResponse)?.statusCode == 200
        && data == Data("synthetic interface".utf8)
      complete.signal()
    }.resume()
    precondition(
      complete.wait(timeout: .now() + 5) == .success && received, "Loopback transfer failed")
    // Finish neither the headers nor the connection. Stop must wake the worker.
    let partial = Darwin.socket(AF_INET, SOCK_STREAM, 0)
    precondition(partial >= 0)
    defer { Darwin.close(partial) }
    var address = sockaddr_in()
    address.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
    address.sin_family = sa_family_t(AF_INET)
    address.sin_addr.s_addr = inet_addr("127.0.0.1")
    address.sin_port = port.bigEndian
    let result = withUnsafePointer(to: &address) {
      $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
        Darwin.connect(partial, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
      }
    }
    precondition(result == 0)
    let prefix = Array("GET / HTTP/1.1\r\n".utf8)
    precondition(send(partial, prefix, prefix.count, 0) == prefix.count)
    usleep(50_000)
    server.stop()
    var pending = pollfd(fd: partial, events: Int16(POLLIN), revents: 0)
    guard poll(&pending, 1, 750) == 1 else {
      print("FAIL: incomplete transfer survived server shutdown")
      exit(1)
    }
    var byte: UInt8 = 0
    precondition(recv(partial, &byte, 1, 0) <= 0)
    let replacement = try second.start(port: port)
    precondition(replacement == port, "Owned listener could not reopen")
    do {
      _ = try second.start(port: 0)
      print("FAIL: second start replaced a live listener")
      exit(1)
    } catch {}
    second.stop()
    let reopened = try server.start(port: port)
    precondition(reopened == port)
    server.stop()
    print(
      "PASS: bounded loopback assets, traversal/symlink/host/method refusals, occupied port and reopen"
    )
  }
}
