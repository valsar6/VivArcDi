const WEB_PROTOCOLS = ["http:", "https:"];
class WebAddress {
  /**
   * The one form of a web address, so that two spellings of the same page compare equal. Unlike
   * `AddressKey` it keeps the query and the fragment, which can name another page.
   *
   * @param url An address, possibly malformed.
   * @returns Its normal form, or null when it is not an `http` or `https` address.
   */
  static of(url) {
    if (url === void 0 || !URL.canParse(url)) {
      return null;
    }
    const { protocol, href } = new URL(url);
    return WEB_PROTOCOLS.includes(protocol) ? href : null;
  }
}
export {
  WebAddress
};
