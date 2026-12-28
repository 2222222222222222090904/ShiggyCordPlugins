(function (vendetta) {
  "use strict";

  // ShiggyCord adaptation of Nexpid's Clean URLs. See README.md and LICENSE.
  const { metro, patcher } = vendetta;
  const unpatches = [];
  // ClearURLs Rules catalog at 0024e1640fb7fe28be7309963685946e37e575dc. See LICENSE-ClearURLs-LGPL-3.0.
  // Each row contains the provider pattern, query rules, raw rules, and exceptions.
  const catalog = [
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?amazon(?:\\.[a-z]{2,}){1,}",["p[fd]_rd_[a-z]*","qid","srs?","__mk_[a-z]{1,3}_[a-z]{1,3}","spIA","ms3_c","[a-z%0-9]*ie","refRID","colii?d","[^a-z%0-9]adId","qualifier","_encoding","smid","field-lbr_brands_browse-bin","ref_?","th","sprefix","crid","keywords","cv_ct_[a-z]+","linkCode","creativeASIN","ascsubtag","aaxitk","hsa_cr_id","sb-ci-[a-z]+","rnid","dchild","camp","creative","content-id","dib","dib_tag","social_share","starsLeft","skipTwisterOG"],["\\/ref=[^/?]*"],["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?amazon(?:\\.[a-z]{2,}){1,}\\/gp\\/.*?(?:redirector.html|cart\\/ajax-update.html|video\\/api\\/)","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?amazon(?:\\.[a-z]{2,}){1,}\\/(?:hz\\/reviews-render\\/ajax\\/|message-us\\?|s\\?)"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?msn\\.com",["cvid","ocid"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?amazon(?:\\.[a-z]{2,}){1,}\\/s\\?",["p[fd]_rd_[a-z]*","qid","srs?","__mk_[a-z]{1,3}_[a-z]{1,3}","spIA","ms3_c","[a-z%0-9]*ie","refRID","colii?d","[^a-z%0-9]adId","qualifier","_encoding","smid","field-lbr_brands_browse-bin","ref_?","th","sprefix","crid","cv_ct_[a-z]+","linkCode","creativeASIN","ascsubtag","aaxitk","hsa_cr_id","sb-ci-[a-z]+","rnid","dchild","camp","creative"],["\\/ref=[^/?]*"],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?fls-na\\.amazon(?:\\.[a-z]{2,}){1,}",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?google(?:\\.[a-z]{2,}){1,}",["ved","bi[a-z]*","gfe_[a-z]*","ei","source","gs_[a-z]*","site","oq","esrc","uact","cd","cad","gws_[a-z]*","atyp","vet","_u","je","dcr","ie","sei","dpr","btn[a-z]*","usg","cd","cad","uact","aqs","sourceid","sxsrf","rlz","i-would-rather-use-firefox","pcampaignid","sca_(?:esv|upv)","iflsig","fbs","ictx","cshid"],[],["^https?:\\/\\/mail\\.google\\.com\\/mail\\/u\\/","^https?:\\/\\/accounts\\.google\\.com\\/o\\/oauth2\\/","^https?:\\/\\/accounts\\.google\\.com\\/signin\\/oauth\\/","^https?:\\/\\/(?:docs|accounts)\\.google(?:\\.[a-z]{2,}){1,}","^https?:\\/\\/([a-z0-9-\\.])*(chat|drive)\\.google\\.com\\/videoplayback","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?google(?:\\.[a-z]{2,}){1,}(?:\\/upload)?\\/drive\\/","^https?:\\/\\/news\\.google\\.com.*\\?hl=.","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?google(?:\\.[a-z]{2,}){1,}\\/s\\?tbm=map.*?gs_[a-z]*=.","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?google(?:\\.[a-z]{2,}){1,}\\/(?:complete\\/search|setprefs|searchbyimage)","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?google(?:\\.[a-z]{2,}){1,}\\/(?:appsactivity|aclk\\?)","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?google(?:\\.[a-z]{2,}){1,}\\/safe[-]?browsing\\/([^&]+)","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?google(?:\\.[a-z]{2,}){1,}\\/async\\/.*"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?googlesyndication\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?doubleclick(?:\\.[a-z]{2,}){1,}",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?googleadservices\\.com",[],[],[]],
    [".*",["(?:%3F)?utm(?:_[a-z_]*)?","(?:%3F)?mtm(?:_[a-z_]*)?","(?:%3F)?ga_[a-z_]+","(?:%3F)?yclid","(?:%3F)?_openstat","(?:%3F)?fb_action_(?:types|ids)","(?:%3F)?fb_(?:source|ref)","(?:%3F)?fbclid","(?:%3F)?action_(?:object|type|ref)_map","(?:%3F)?gs_l","(?:%3F)?mkt_tok","(?:%3F)?hmb_(?:campaign|medium|source)","(?:%3F)?gclid","(?:%3F)?srsltid","(?:%3F)?otm_[a-z_]*","(?:%3F)?cmpid","(?:%3F)?os_ehash","(?:%3F)?_ga","(?:%3F)?_gl","(?:%3F)?__twitter_impression","(?:%3F)?wt_?z?mc","(?:%3F)?wtrid","(?:%3F)?[a-z]?mc","(?:%3F)?dclid","Echobox","(?:%3F)?spm","(?:%3F)?vn(?:_[a-z]*)+","(?:%3F)?tracking_source","(?:%3F)?ceneo_spo","(?:%3F)?itm_(?:campaign|medium|source)","(?:%3F)?__hsfp","(?:%3F)?__hssc","(?:%3F)?__hstc","(?:%3F)?_hsenc","(?:%3F)?__s","(?:%3F)?hsCtaTracking","(?:%3F)?mc_(?:eid|cid|tc)","(?:%3F)?ml_subscriber","(?:%3F)?ml_subscriber_hash","(?:%3F)?msclkid","(?:%3F)?oly_anon_id","(?:%3F)?oly_enc_id","(?:%3F)?rb_clickid","(?:%3F)?s_cid","(?:%3F)?vero_conv","(?:%3F)?vero_id","(?:%3F)?wickedid","(?:%3F)?twclid"],[],["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?matrix\\.org\\/_matrix\\/","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?(?:cloudflare\\.com|prismic\\.io|tangerine\\.ca|gitlab\\.com)","^https?:\\/\\/myaccount.google(?:\\.[a-z]{2,}){1,}","^https?:\\/\\/accounts.google(?:\\.[a-z]{2,}){1,}","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?gcsip\\.(?:com|nl)[^?]*\\?.*?&?ref_?=.","^https?:\\/\\/[^/]+/[^/]+/[^/]+\\/-\\/refs\\/switch[^?]*\\?.*?&?ref_?=.","^https?:\\/\\/bugtracker\\.[^/]*\\/[^?]+\\?.*?&?ref_?=[^/?&]*","^https?:\\/\\/comment-cdn\\.9gag\\.com\\/.*?comment-list.json\\?","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?battle\\.net\\/login","^https?:\\/\\/blizzard\\.com\\/oauth2","^https?:\\/\\/kreditkarten-banking\\.lbb\\.de","^https?:\\/\\/www\\.tinkoff\\.ru","^https?:\\/\\/www\\.cyberport\\.de\\/adscript\\.php","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?tweakers\\.net\\/ext\\/lt\\.dsp\\?.*?(?:%3F)?&?ref_?=.","^https?:\\/\\/git(lab)?\\.[^/]*\\/[^?]+\\?.*?&?ref_?=[^/?&]*","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?amazon(?:\\.[a-z]{2,}){1,}\\/message-us\\?","^https?:\\/\\/authorization\\.td\\.com","^https?:\\/\\/support\\.steampowered\\.com","^https?:\\/\\/privacy\\.vakmedianet\\.nl\\/.*?ref=","^https?:\\/\\/sso\\.serverplan\\.com\\/manage2fa\\/check\\?ref=","^https?:\\/\\/login\\.meijer\\.com\\/.*?\\?ref=","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?facebook\\.com\\/(?:login_alerts|ajax|should_add_browser)/","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?facebook\\.com\\/groups\\/member_bio\\/bio_dialog\\/","^https?:\\/\\/api\\.taiga\\.io","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?gog\\.com\\/click\\.html","^https?:\\/\\/login\\.progressive\\.com","^https?:\\/\\/www\\.sephora\\.com\\/api\\/","^https?:\\/\\/www\\.contestgirl\\.com","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?agenciatributaria\\.gob\\.es","^https?:\\/\\/login\\.ingbank\\.pl","^wss?:\\/\\/(?:[a-z0-9-]+\\.)*?zoom\\.us","^https?:\\/\\/api\\.bilibili\\.com","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?onet\\.pl\\/[^?]*\\?.*?utm_campaign=.","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?stripe\\.com\\/[^?]+.*?&?referrer=[^/?&]*","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?lichess\\.org\\/login.*?&?referrer=.*?","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?microsoft\\.com\\/.*?research\\/redirect","^https?:\\/\\/like.co\\/api\\/like\\/likebutton\\/[^?]+.*?&?referrer=[^/?&]*","^https?:\\/\\/button.like.co\\/in\\/.*?&?referrer=[^/?&]*","^https?:\\/\\/www\\.mma\\.go\\.kr","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?github\\.com","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?billiger\\.de\\/.*?mc=","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?youtrack\\.cloud","^https?:\\/\\/cu\\.bankid\\.com","^https?:\\/\\/login\\.aliexpress\\.us","^https?:\\/\\/ieeexplore\\.ieee\\.org","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?sendgb\\.com\\/upload\\/?.*?utm_source=","^https?:\\/\\/firebaseappdistribution\\.googleapis\\.com\\/app-binary-downloads\\/projects\\/?.*?utm_source=","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?irs\\.gov"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?adtech(?:\\.[a-z]{2,}){1,}",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?bf-ad(?:\\.[a-z]{2,}){1,}",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?amazon-adsystem(?:\\.[a-z]{2,}){1,}",[],[],["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?amazon-adsystem(?:\\.[a-z]{2,}){1,}\\/v3\\/oor\\?"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?adsensecustomsearchads(?:\\.[a-z]{2,}){1,}",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?(youtube\\.com|youtu\\.be)",["feature","gclid","is","kw","si","pp"],[],["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?youtube\\.com\\/signin\\?.*?"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?youtube\\.com\\/pagead",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?youtube\\.com\\/api\\/stats\\/ads",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?facebook\\.com",["hc_[a-z_%\\[\\]0-9]*","[a-z]*ref[a-z]*","__tn__","eid","__(?:xts|cft)__(?:\\[|%5B)\\d(?:\\]|%5D)","comment_tracking","dti","app","video_source","ftentidentifier","pageid","padding","ls_ref","action_history","tracking","referral_code","referral_story_type","eav","sfnsn","idorvanity","wtsid","rdc","rdr","paipv","_nc_x","_rdr","mibextid"],[],["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?facebook\\.com\\/.*?(plugins|ajax)\\/","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?facebook\\.com\\/dialog\\/(?:share|send)","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?facebook\\.com\\/groups\\/member_bio\\/bio_dialog\\/","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?facebook\\.com\\/photo\\.php\\?","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?facebook\\.com\\/privacy\\/specific_audience_selector_dialog\\/","^https?:\\/\\/(?:[a-z0-9-]+\\.)*?facebook\\.com\\/photo\\/download\\/"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?twitter.com",["(?:ref_?)?src","s","cn","ref_url","t"],[],["^https?:\\/\\/twitter.com\\/i\\/redirect"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?x.com",["(?:ref_?)?src","s","cn","ref_url","t"],[],["^https?:\\/\\/x.com\\/i\\/redirect"]],
    ["^https?:\\/\\/(?:(?:[a-z0-9-]+\\.)*?reddit.com|click\\.redditmail\\.com\\/.*?url=)",["%24deep_link","\\$deep_link","correlation_id","ref_campaign","ref_source","%243p","rdt","\\$3p","%24original_url","\\$original_url","_branch_match_id","share_id"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?netflix.com",["trackId","tctx","jb[a-z]*?"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?techcrunch\\.com",["ncid","sr","sr_share","guccounter","guce_referrer","guce_referrer_sig"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?bing(?:\\.[a-z]{2,}){1,}",["cvid","sk","sp","sc","qs","qp"],[],["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?bing(?:\\.[a-z]{2,}){1,}\\/WS\\/redirect\\/"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?tweakers\\.net",["nb","u"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?twitch\\.com",["tt_medium","tt_content"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?vivaldi\\.com",["pk_campaign","pk_kwd"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?indeed\\.com",["from","alid","[a-z]*tk"],[],["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?indeed\\.com\\/rc\\/clk"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?hh\\.ru",["vss","t","swnt","grpos","ptl","stl","exp","plim"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?ebay(?:\\.[a-z]{2,}){1,}",["_trkparms","_trksid","_from","hash"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?cnet\\.com",["ftag"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?imdb\\.com",["ref_","pf_rd_[a-z]*"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?govdelivery\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?walmart\\.com",["u1","ath[a-z]*"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?net\\-parade\\.it",["pl"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?prvnizpravy\\.cz",["xid"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?youku\\.com",["tpa"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?nytimes\\.com",["smid"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?tchibo\\.de",["wbdcd"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?steampowered\\.com",["snr"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?steamcommunity\\.com",[],[],[]],
    ["https?:\\/\\/outgoing\\.prod\\.mozaws\\.net\\/",[],[],[]],
    ["https?:\\/\\/([a-z0-9-.]*\\.)shutterstock\\.com",["src"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?mozilla\\.org",["src","platform","redirect_source"],[],["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?mozilla.org\\/api"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?readdc\\.com",["ref"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?dailycodingproblem\\.com",["email"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?github\\.com",["email_token","email_source"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?deviantart\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?site2\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?site\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?site3\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?aliexpress(?:\\.[a-z]{2,}){1,}",["ws_ab_test","btsid","algo_expid","algo_pvid","gps-id","scm[_a-z-]*","cv","af","mall_affr","sk","dp","terminal_id","aff_request_id"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?mozillazine\\.org",["sid"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?9gag\\.com",["ref"],[],["^https?:\\/\\/comment-cdn\\.9gag\\.com\\/.*?comment-list.json\\?"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?linksynergy\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?giphy\\.com",["ref"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?gate\\.sc",[],[],[]],
    ["^https?:\\/\\/vk\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?woot\\.com",["ref_?"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?vitamix\\.com",["_requestid","cid","dl","di","sd","bi"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?curseforge\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?messenger\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?nypost\\.com",["__twitter_impression"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?ozon\\.ru",["partner"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?norml\\.org",["link_id","can_id","source","email_referrer","email_subject"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?linkedin\\.com",["refId","trk","li[a-z]{2}","trackingId"],[],["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?linkedin\\.com\\/flagship-web\\/jobs\\/search-results\\/"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?linkedin\\.com\\/learning",["u"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?smartredirect\\.de",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?spiegel\\.de",["b"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?rutracker\\.org",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?instagram\\.com",["igshid","igsh"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?imgsrc\\.ru",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?boredpanda\\.com",["h"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?awstrack\\.me",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?exactag\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?bahn\\.de",["dbkanal_[0-9]{3}"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?disq\\.us",["cuid"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?anonym\\.to",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?moosejaw\\.com",["cm_lm","cm_mmc","webUserId","spMailingID","spUserID","spJobID","spReportId"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?80000hours\\.org",["int_campaign"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?spotify\\.com",["si"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?(?:yandex(?:\\.[a-z]{2,}){1,}|ya\\.ru)",["lr","redircnt"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?healio\\.com",["ecp","m_bt"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?zoho\\.com",["iref"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?snapchat\\.com",["sc_referrer","sc_ua"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?medium\\.com",["source"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?swp\\.de",["source"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?wps\\.com",["from"],[],[]],
    ["^https?:\\/\\/(?:accounts\\.)?firefox\\.com",["entrypoint","form_type"],[],[]],
    ["^https?:\\/\\/(?:support\\.)?mozilla\\.org",["as"],[],[]],
    ["^https?:\\/\\/kevinroebert\\.gitlab\\.io\\/ClearUrls\\/void\\/index\\.html",["test"],[],[]],
    ["^https?:\\/\\/kevinroebert\\.gitlab\\.io\\/ClearUrls\\/void\\/block\\.svg",[],[],[]],
    ["^https?:\\/\\/test\\.clearurls\\.xyz\\/void\\/index\\.html",["test"],[],[]],
    ["^https?:\\/\\/test\\.clearurls\\.xyz\\/void\\/block\\.svg",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?diepresse\\.com",["from","xtor","xt_at"],[],[]],
    ["^https?:\\/\\/newsletter\\.lidl(?:\\.[a-z]{2,}){1,}",["x"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?allegro\\.pl",["reco_id","sid"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?backcountry\\.com",["CMP_SKU","MER","mr:trackingCode","mr:device","mr:adType","iv_","CMP_ID","k_clickid","rmatt","INT_ID","ti","fl"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?meetup\\.com",["rv","_xtd"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?apple\\.com",["app","ign-itsc[a-z]+"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?alabout\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?newyorker\\.com",["source","bxid","cndid","esrc","mbid"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?gog\\.com",["track_click","link_id"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?tradedoubler\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?theguardian\\.com",["CMP"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?srvtrck\\.com",[],[],[]],
    ["^https?:\\/\\/mysku\\.ru",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?admitad\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?taobao\\.com",["price","sourceType","suid","ut_sk","un","share_crt_v","sp_tk","cpp","shareurl","short_name","app","scm[_a-z-]*","pvid","algo_expid","algo_pvid","ns","abbucket","ali_refid","ali_trackid","acm","utparam","pos","abtest","trackInfo","utkn","scene","mytmenu","turing_bucket","lygClk","impid","bftTag","bftRwd","spm","_u"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?tmall\\.com",["price","sourceType","suid","ut_sk","un","share_crt_v","sp_tk","cpp","shareurl","short_name","app","scm[_a-z-]*","pvid","algo_expid","algo_pvid","ns","abbucket","ali_refid","ali_trackid","acm","utparam","pos","abtest","trackInfo","user_number_id","utkn","scene","mytmenu","turing_bucket","lygClk","impid","bftTag","bftRwd","activity_id"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?tb\\.cn",["sm"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?bilibili\\.com",["callback","spm_id_from","from_source","from","seid","mid","share_source","msource","refer_from","share_from","share_medium","share_source","share_plat","share_tag","share_session_id","timestamp","unique_k","vd_source","plat_id","buvid","is_story_h5","up_id"],[],["^https?:\\/\\/api\\.bilibili\\.com","^https?:\\/\\/space\\.bilibili\\.com"]],
    ["^https?:\\/\\/space\\.bilibili\\.com",["spm_id_from"],[],[]],
    ["^https?:\\/\\/m\\.bilibili\\.com",["bbid","ts"],[],[]],
    ["^https?:\\/\\/live\\.bilibili\\.com",["visit_id","session_id","broadcast_type","is_room_feed"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?marketscreener\\.com",["type_recherche","mots","noredirect","RewriteLast","lien","aComposeInputSearch","type_recherche_forum","add_mots","countview"],[],["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?marketscreener\\.com\\/search\\/\\?"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?marketscreener\\.com\\/search\\/\\?",["type_recherche","noredirect","RewriteLast","lien","aComposeInputSearch","type_recherche_forum","countview"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?bestbuy\\.com",["irclickid","irgwc","loc","acampID","mpid","intl"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?digidip\\.net",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?tiktok\\.com",["u_code","preview_pb","_d","_t","_r","timestamp","user_id","share_app_name","share_iid","source"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?xiaohongshu\\.com",["xhsshare","author_share","type","xsec_source","share_from_user_hidden","app_version","ignoreEngage","app_platform","apptime","appuid","shareRedId","share_id","exSource","verifyUuid","verifyType","verifyBiz"],[],["^https?:\\/\\/edith\\.xiaohongshu\\.com\\/api\\/sns\\/web\\/v1\\/user\\/hover_card"]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?autoplus\\.fr",["idprob","hash","sending_id","site_id","dr_tracker"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?bigfishgames\\.com",["pc","npc","npv[0-9]+","npi"],["\\?pc$"],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?dpbolvw\\.net",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?humblebundle\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?cafepedagogique\\.net",["actId","actCampaignType","actSource"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?bloculus\\.com",["tl_[a-z_]+"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?mailpanion\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?signtr\\.website",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?mailtrack\\.io",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?zillow\\.com",["rtoken"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?realtor\\.com",["ex","identityID","MID","RID"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?redfin\\.com",["riftinfo"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?epicgames\\.com",["epic_affiliate","epic_gameId"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?onet\\.pl",["srcc","utm_v","utm_medium","utm_source"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?allrecipes\\.com",["internalSource","referringId","referringContentType","clickId"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?europe1\\.fr",["xtor"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?effiliation\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?argos\\.co\\.uk",["istCompanyId","istFeedId","istItemId","istBid","clickOrigin"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?hlserve\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?thunderbird\\.net",["src"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?cnbc\\.com",["__source"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?roblox\\.com",["refPageId"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?cell\\.com",["_returnURL"],[],[]],
    ["^https?:\\/\\/academic\\.oup\\.com",["redirectedFrom"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?flexlinkspro\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?agata88\\.com",["source"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?hs\\.fi",["share"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?yle\\.fi",["origin"],[],[]],
    ["^https?:\\/\\/refer\\.ccbill\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?flipkart\\.com",["otracker.?","ssid","[cilp]id","marketplace","store","srno","store","ppn","ppt","fm","collection-tab-name","sattr\\[\\]","p\\[\\]","st","qH","hpid","ctx","nnc"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?idealo\\.de",["sid","src","siteId","lcb","leadOutUrl","offerListId","osId","cancelUrl","disc"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?idealo-partner\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?teletrader\\.com",["internal"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?webgains\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?deeplearning\\.ai",["ecid","_hsmi","_hsenc"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?getpocket\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?gamespot\\.com",["PostType","ServiceType","ftag","UniqueID","TheTime"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?tokopedia\\.com",["src","trkid","whid"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?wkorea\\.com",["ddw","ds_ch"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?eonline\\.com",["source","medium","content"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?reuters\\.com",["taid"],[],[]],
    ["^https?:\\/\\/app\\.adjust\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?change\\.org",["source_location","psf_variant","share_intent"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?ceneo\\.pl",["tag"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?wired\\.com",["intcid"],[],[]],
    ["^https?:\\/\\/arms-retcode\\.aliyuncs\\.com",["pid","uid","tag","release","environment","sample","behavior","enableSPA","enableLinkTrace","page","begin","c2","c3","success","code","msg","api","traceId","pv_id","flag","sr","vp","ct","_v","sampling","dl","post_res"],[],[]],
    ["^https?://(?:[a-z0-9-]+\\.)*?nikkei\\.co(?:m|\\.jp)",["adid","i_cid","n_cid","waad"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?weibo\\.(cn|com)",["weibo_id","dt_dapp"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?fiverr\\.com",["context_referrer","source","ref_ctx_id","funnel"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?etsy\\.com",["click_key","click_sum","organic_search_click"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?magento\\.com",["itm_campaign","itm_medium","itm_source","itm_term"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?novinky\\.cz",["dop_ab_variant","dop_source_zone_name","dop_req_id","dop_id","source","seq_no"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?aktualne\\.cz",["dop_ab_variant","dop_source_zone_name","dop_req_id","dop_id"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?seznamzpravy\\.cz",["dop_ab_variant","dop_source_zone_name","dop_req_id","dop_id","source","seq_no"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?billiger\\.de",["log","p"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?respekt\\.cz",["sznclid","dop_ab_variant","dop_source_zone_name","dop_req_id","dop_id"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?faei\\.cz",["sznclid","dop_ab_variant","dop_source_zone_name","dop_req_id","dop_id"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?iprima\\.cz",["sznclid","dop_ab_variant","dop_source_zone_name","dop_req_id","dop_id"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?nova\\.cz",["sznclid","dop_ab_variant","dop_source_zone_name","dop_req_id","dop_id"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?duckduckgo\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?mercadoli[bv]re\\.com",["DEAL_ID","L","S","T","V","pdp_filters","position","search_layout","tracking_id","type","c_[_a-zA-Z]+","me\\.[_a-zA-Z]+","reco_[_a-zA-Z]+","ad_click_id"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?quizlet\\.com",["funnelUUID"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?bbc\\.com",["xtor","at_[a-z_]+"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?airbnb\\.(com|ae|ca|co\\.in|co\\.nz|co\\.uk|co\\.za|com\\.au|com\\.mt|com\\.sg|de|gy|ie)",["federated_search_id","search_type","source","source_impression_id"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?partner-ads\\.com",[],[],[]],
    ["^https?://(?:[a-z0-9-]+\\.)*?kahoot\\.it",["refer_method"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?href\\.li",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?adform\\.net",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?artefact\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?awin1\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?telekom\\.de",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?loginfra\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?umblr\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?goodreads\\.com",["from_search","from_srp","qid","rank","ac"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?sohu\\.com",["pvid","scm"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?shopee\\.(com|co\\.th|tw)",["publish_id","sp_atk","xptdk"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?lazada\\.(com|co\\.th|co\\.id|com\\.my|com\\.ph|sg|vn)",["clickTrackInfo","abid","pvid","ad_src","spm","src","from","scm","pa","pid_pvid","did","mp","cid","impsrc","pos"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?pantip\\.com",[],["#lead.*"],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?skimresources\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?office-partner\\.de",["sPartner","campaign"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?mozgcp\\.net",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?thetimes\\.co\\.uk",["shareToken"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?metro\\.co\\.uk",["ito"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?forbes\\.com",["sh"],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?viglink\\.com",[],[],[]],
    ["^https?:\\/\\/(?:[a-z0-9-]+\\.)*?nordwolle\\.com",["_sc","_sid","_ss"],[],[]],
  ];
  const privateParameter = /^(?:x-amz-.+|x-goog-.+|access_token|api_key|auth|expires|hash|key|key-pair-id|oauth_token|policy|sig|signature|state|token)$/;
  const messageLinks = /(\x60+)[\s\S]*?\1|https?:\/\/[^\s<>"'\x60]+/gi;

  function parameterName(parameter) {
    const name = parameter.split("=", 1)[0];
    try {
      return decodeURIComponent(name).toLowerCase();
    } catch {
      return name.toLowerCase();
    }
  }

  const urlParts = /^(https?:\/\/([^/?#\s]+)[^?#]*)(?:\?([^#]*))?(#.*)?$/i;
  let providerRules;

  function regexes(patterns) {
    return patterns.flatMap(pattern => {
      try {
        return [new RegExp(pattern, "i")];
      } catch {
        return [];
      }
    });
  }

  function providers() {
    providerRules ??= catalog.flatMap(([site, query, raw, exceptions]) => {
      const [url] = regexes([site]);
      if (!url || (!query.length && !raw.length)) return [];
      return [{ url, query: regexes(query), raw: regexes(raw), exceptions: regexes(exceptions) }];
    });
    return providerRules;
  }

  function stripParameters(parts, shouldRemove) {
    if (!parts[3]) return parts[0];
    const parameters = parts[3].split("&");
    const kept = parameters.filter(parameter => !shouldRemove(parameterName(parameter)));
    if (kept.length === parameters.length) return parts[0];
    const search = kept.join("&");
    return parts[1] + (search ? "?" + search : "") + (parts[4] ?? "");
  }

  function cleanUrl(url) {
    const original = urlParts.exec(url);
    if (!original?.[3] || original[2].includes("@")) return url;
    const host = original[2].split(":")[0].toLowerCase().replace(/\.$/, "");
    if (host === "cdn.discordapp.com" || host === "media.discordapp.net") return url;
    if (original[3].split("&").some(parameter => privateParameter.test(parameterName(parameter)))) return url;

    const origin = url.slice(0, url.indexOf("://") + 3) + original[2];
    let cleaned = url;
    for (const provider of providers()) {
      if (!provider.url.test(cleaned) || provider.exceptions.some(exception => exception.test(cleaned))) continue;
      const parts = urlParts.exec(cleaned);
      cleaned = stripParameters(parts, name => provider.query.some(rule => rule.test(name)));
      for (const raw of provider.raw) {
        const candidate = cleaned.replace(raw, "");
        const changed = urlParts.exec(candidate);
        if (changed && candidate.slice(0, candidate.indexOf("://") + 3) + changed[2] === origin) {
          cleaned = candidate;
        }
      }
    }

    // Keep the previously requested Spotify share-link cleanup on mobile.
    if (host === "open.spotify.com") {
      cleaned = stripParameters(urlParts.exec(cleaned), name => name === "si" || name === "sci");
    }
    return cleaned;
  }

  function cleanText(content) {
    return content.replace(messageLinks, token => {
      if (token.charCodeAt(0) === 96) return token;
      let candidate = token.replace(/[.,;!?]+$/, "");
      while (candidate.endsWith(")") || candidate.endsWith("]")) {
        const close = candidate.at(-1);
        const open = close === ")" ? "(" : "[";
        if (candidate.split(close).length <= candidate.split(open).length) break;
        candidate = candidate.slice(0, -1);
      }
      return cleanUrl(candidate) + token.slice(candidate.length);
    });
  }

  function cleanNodes(nodes) {
    let updated = nodes;
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!node || typeof node !== "object") continue;
      let next = node;
      if (node.type === "link" && typeof node.target === "string") {
        const target = cleanUrl(node.target);
        if (target !== node.target) {
          const content = Array.isArray(node.content)
            ? node.content.map(label => label?.type === "text" && label.content === node.target
              ? { ...label, content: target }
              : label)
            : node.content === node.target ? target : node.content;
          next = { ...node, target, content };
        }
      } else {
        for (const key of ["content", "items"]) {
          if (!Array.isArray(node[key])) continue;
          const children = cleanNodes(node[key]);
          if (children !== node[key]) next = { ...next, [key]: children };
        }
      }
      if (next !== node) {
        if (updated === nodes) updated = nodes.slice();
        updated[i] = next;
      }
    }
    return updated;
  }

  const logged = new Set();
  function reportOnce(event) {
    if (logged.has(event)) return;
    logged.add(event);
    console.log("[CleanURLs] " + event);
  }

  function onLoad() {
    if (unpatches.length) return;
    const actionModule = globalThis.bunny?.metro?.findByFilePath?.("actions/MessageActionCreators.tsx", false);
    const preferred = actionModule?.default ?? actionModule;
    const messages = typeof preferred?.sendMessage === "function"
      ? preferred
      : metro.findByProps("sendMessage", "editMessage");
    const installed = [];
    for (const [method, index] of [["sendMessage", 1], ["_sendMessage", 1], ["editMessage", 2]]) {
      if (typeof messages?.[method] !== "function") continue;
      unpatches.push(patcher.before(method, messages, args => {
        const message = args[index];
        if (typeof message?.content !== "string") return;
        const content = cleanText(message.content);
        if (content === message.content) return;
        reportOnce("cleaned " + method);
        const updated = args.slice();
        updated[index] = { ...message, content };
        return updated;
      }));
      installed.push(method);
    }

    const rowModule = globalThis.bunny?.metro?.findByFilePath?.(
      "modules/messages/native/renderer/createMessageContent.tsx", false,
    );
    const formatMessage = typeof rowModule?.default === "function" ? "default" : "createMessageContent";
    if (typeof rowModule?.[formatMessage] === "function") {
      unpatches.push(patcher.after(formatMessage, rowModule, (_, message) => {
        if (!Array.isArray(message?.content)) return;
        const updated = cleanNodes(message.content);
        if (updated === message.content) return;
        reportOnce("cleaned rendered link");
        return { ...message, content: updated };
      }));
      installed.push("createMessageContent");
    } else {
      const rows = metro.findByName("RowManager")?.prototype;
      if (typeof rows?.generate === "function") {
        unpatches.push(patcher.after("generate", rows, ([data], row) => {
          const content = row?.message?.content;
          if (data?.rowType !== 1 || !Array.isArray(content)) return;
          const updated = cleanNodes(content);
          if (updated !== content) {
            reportOnce("cleaned rendered link");
            row.message.content = updated;
          }
        }));
        installed.push("RowManager");
      }
    }
    reportOnce("r3 hooks=" + installed.join(","));
  }

  function onUnload() {
    while (unpatches.length) unpatches.pop()();
    logged.clear();
  }

  return { onLoad, onUnload };
})(vendetta);
