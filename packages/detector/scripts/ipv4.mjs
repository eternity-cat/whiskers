// Playwright always tries IPv6 first and gives up on a network where IPv6 is broken. Here IPv4 is used when the host has it.
import dns from "node:dns";

const lookup = dns.promises.lookup;
dns.promises.lookup = async (host, options) => {
  if (options?.family !== 6) return lookup(host, options);
  const hasIPv4 = await lookup(host, { family: 4 }).then(
    () => true,
    () => false,
  );
  if (hasIPv4) throw new Error(`${host}: IPv4 is used`);
  return lookup(host, options);
};
