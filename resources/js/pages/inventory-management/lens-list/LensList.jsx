import React from "react";
import LensStock from "../../optician-center/lens-stock/LensStock";

// Same lens table as Optician Center > Lens Stock: server paging, search, stock status.
const LensList = () => <LensStock section="Stock Management" title="Lens List" stockItemsOnly />;

export default LensList;
