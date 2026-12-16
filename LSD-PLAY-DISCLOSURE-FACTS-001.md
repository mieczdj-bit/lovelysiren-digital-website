# Play disclosure preparation

RTA source describes guest local play, optional Google authentication and product identity linking, Play purchase verification, and Nearby BLE sessions. Online account services and advertising require separate configuration. Confirm the exact shipped SDK versions, network traffic, permissions, age treatment, ad consent, retention and deletion behavior with the RTA Producer before submitting Data Safety or Families declarations. Do not claim production account deletion or real purchase restoration is active based on emulator tests.

The website privacy and deletion pages describe verified requests. RTA Privacy v1.2 is a review candidate. Advertising uses Google AdMob where configured, including banner and rewarded formats. Verify the final build's ad settings, identifiers and UMP behavior with actual device tests.

No verified AdMob publisher ID was found in website source. Obtain the personalized app-ads.txt snippet from AdMob, review it, then publish it at the developer website root and link that domain in the Play listing. Do not publish a placeholder ID. Google instructions are at https://support.google.com/admob/answer/9363762.
